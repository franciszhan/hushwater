// Boss icons: one flat drawn emblem per great one, thirty in all. Each is a square of hard-edged colour shapes
// (the animal's own three to five colours, no gradients, no outlines) on a blue-black ground with a faint halo.
// HushBossIcons.svg(id, size) gives the markup, .url(id, size) a cached data URL for an <img>.
(() => {
  const INK = '#0b111c';
  const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const S = (d, stroke, w, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" ${more}/>`;
  const C = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const R = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const eye = (x, y, r, fill, pupil = INK) => C(x, y, r, fill) + C(x, y, r * .45, pupil);
  const dots = (list, r, fill) => list.map(([x, y, q]) => C(x, y, q || r, fill)).join('');
  const spin = (n, cx, cy, make, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(from + i * 360 / n).toFixed(1)} ${cx} ${cy})">${make(i)}</g>`).join('');
  const spiral = (cx, cy, r, turns, stroke, w, start = 0) => {
    let d = '';
    for (let i = 0, n = Math.ceil(turns * 14); i <= n; i++) { const f = i / n, a = start + f * turns * Math.PI * 2, q = r * (1 - f * .92); d += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1); }
    return S(d, stroke, w, 'stroke-linejoin="round"');
  };
  const zig = (x, y, step, n, amp, stroke, w) => { let d = `M${x} ${y}`; for (let i = 0; i < n; i++) d += `l${step / 2} ${-amp}l${step / 2} ${amp}`; return S(d, stroke, w, 'stroke-linejoin="miter"'); };
  const star = (x, y, r, fill) => P(`M${x} ${y - r}L${x + r * .28} ${y - r * .28}L${x + r} ${y}L${x + r * .28} ${y + r * .28}L${x} ${y + r}L${x - r * .28} ${y + r * .28}L${x - r} ${y}L${x - r * .28} ${y - r * .28}Z`, fill);

  const ICONS = {};
  const icon = (id, name, halo, draw) => { ICONS[id] = { name, halo, draw }; };

  // ---------------------------------------------------------------- the twelve that already sail
  icon('hundredth', 'The Hundredth Watcher', '#1b2a26', () => {
    const a = '#6f7a5c', d = '#2c3626', l = '#a9b48a', g = '#ffb648';
    return P('M18 92Q14 54 34 44L66 44Q86 54 82 92Z', a) +
      P('M31 46Q28 14 50 12Q72 14 69 46Z', l) +
      P('M28 28Q30 6 50 6Q70 6 72 28Q61 20 50 23Q39 20 28 28Z', d) +
      dots([[40, 13], [50, 11], [60, 13]], 1.8, a) +
      R(36, 29, 28, 3.2, d) + P('M38 34L47 34L45 38L39 38Z', g) + P('M53 34L62 34L61 38L55 38Z', g) + R(46, 41, 8, 2, d) +
      P('M18 62Q30 54 40 68L34 78Q26 70 17 76Z', d) + P('M82 62Q70 54 60 68L66 78Q74 70 83 76Z', d) +
      P('M30 67L70 67Q68 86 50 86Q32 86 30 67Z', l) + R(30, 67, 40, 3.5, d) +
      P('M50 46Q60 56 55 67L45 67Q41 58 50 46Z', g) + P('M50 56Q54 61 52 67L48 67Q47 62 50 56Z', '#fff2c0') +
      zig(22, 92, 8, 7, 4, d, 2.4);
  });

  icon('keptone', 'The Kept One', '#4a1c26', () => {
    const w = '#f6f4ee', g = '#b8bcc6', r = '#d8241a', body = 'M34 24Q74 4 82 32Q86 58 50 56Q16 56 20 76Q28 96 72 85';
    return S(body, w, 16, 'stroke-linecap="round"') + S(body, g, 16, 'stroke-dasharray="2 7" stroke-dashoffset="-12"') + S(body, w, 7, 'stroke-linecap="round"') +
      S(body, r, 2.6, 'stroke-dasharray="5 6" stroke-dashoffset="-14"') +
      P('M70 77L92 72L82 84L94 94L70 92Z', r) +
      P('M44 12L10 22Q5 28 12 32L44 38Q52 26 44 12Z', w) +
      P('M44 12L56 4L50 18L62 14L50 28Z', r) +
      S('M14 25Q2 34 8 50', r, 2.2, 'stroke-linecap="round"') + S('M18 30Q14 44 24 52', r, 2.2, 'stroke-linecap="round"') +
      P('M12 32L30 35L16 36Z', g) + eye(33, 23, 3.6, r, w) + dots([[15, 24]], 1.2, g);
  });

  icon('custodian', 'The Custodian', '#1c2630', () => {
    const a = '#6f7f8a', d = '#3a4854', l = '#b9c7c9', r = '#ff5a3a', m = '#5f8a4a';
    return `<g transform="rotate(-5 50 50)">` +
      R(31, 72, 15, 20, d) + R(54, 72, 15, 20, d) + R(29, 34, 42, 40, a) +
      R(10, 28, 28, 22, l) + R(62, 28, 28, 22, l) + R(6, 54, 22, 26, a) + R(72, 54, 22, 26, a) +
      R(6, 54, 22, 5, d) + R(72, 54, 22, 5, d) +
      R(37, 8, 26, 24, l) + R(37, 8, 26, 6, d) + eye(50, 22, 6, r, '#ffe0b0') +
      P('M50 42L59 54L50 66L41 54Z', r) + P('M50 48L54.5 54L50 60L45.5 54Z', d) +
      P('M10 28L38 28L38 34L33 38L28 33L22 39L16 34L10 37Z', m) + P('M62 28L90 28L90 36L84 33L78 38L72 33L66 37L62 34Z', m) +
      P('M37 8L63 8L63 12L56 15L50 11L43 15L37 12Z', m) +
      R(33, 86, 11, 2.5, l) + R(56, 86, 11, 2.5, l) + dots([[13, 73], [21, 73], [79, 73], [87, 73]], 2, l) + `</g>`;
  });

  icon('hydra', 'The Seven-Necked', '#14261c', () => {
    const a = '#3f6a4a', d = '#24402c', l = '#a8d08a', y = '#f2e24a';
    const head = (x, y0, rot, col) => `<g transform="rotate(${rot} ${x} ${y0})">` + P(`M${x} ${y0 - 11}L${x + 7} ${y0 - 1}L${x} ${y0 + 6}L${x - 7} ${y0 - 1}Z`, col) + C(x - 2.6, y0 - 2, 1.5, y) + C(x + 2.6, y0 - 2, 1.5, y) + `</g>`;
    return S('M30 80Q8 66 11 42', a, 6) + S('M70 80Q92 66 89 42', a, 6) +
      S('M36 76Q20 50 24 24', l, 6) + S('M64 76Q80 50 76 24', l, 6) +
      S('M44 72Q36 40 38 14', a, 6) + S('M56 72Q64 40 62 14', a, 6) +
      S('M36 76Q20 50 24 24', d, 6, 'stroke-dasharray="2 6"') + S('M64 76Q80 50 76 24', d, 6, 'stroke-dasharray="2 6"') +
      head(11, 40, -12, l) + head(89, 40, 12, l) + head(24, 22, -8, a) + head(76, 22, 8, a) + head(38, 13, -4, l) + head(62, 13, 4, l) +
      P('M14 94Q18 66 50 62Q82 66 86 94Z', d) + zig(22, 92, 8, 7, 5, l, 2.4) +
      S('M50 72L50 50', a, 11) +
      P('M34 44L50 24L66 44L60 58L50 50L40 58Z', a) + P('M44 30L50 24L56 30L50 38Z', l) +
      P('M40 58L44 50L47 58Z', y) + P('M60 58L56 50L53 58Z', y) +
      P('M39 42L47 41L45 46Z', y) + P('M61 42L53 41L55 46Z', y);
  });

  icon('gravecrab', 'The Reef Baron', '#2a1a1c', () => {
    const a = '#c8553a', d = '#7a2a1c', l = '#f0b890', t = '#3fd0c0';
    return S('M24 68L10 76L8 92', d, 5, 'stroke-linejoin="miter"') + S('M30 72L22 82L24 94', d, 5) + S('M76 68L90 76L92 92', d, 5) + S('M70 72L78 82L76 94', d, 5) +
      S('M50 44V16M50 30L39 19M50 34L62 18M62 18L70 20M39 19L36 10', t, 4.2, 'stroke-linecap="square"') +
      P('M28 46L24 30L44 30L40 46Z', l) + P('M20 30L48 30L46 34L22 34Z', t) +
      P('M60 46Q58 34 66 30Q76 32 74 46Z', l) + dots([[64, 37], [69, 35], [68, 41]], 1.3, a) +
      P('M14 60Q16 40 50 40Q84 40 86 60Q82 78 50 78Q18 78 14 60Z', a) +
      P('M22 66Q50 74 78 66Q72 78 50 78Q28 78 22 66Z', d) +
      spiral(36, 56, 7, 1.6, l, 2) + spiral(64, 56, 7, 1.6, l, 2, 3.14) + dots([[50, 50], [50, 58], [44, 66], [56, 66]], 2, l) +
      P('M4 46Q0 22 20 14L25 26Q14 28 15 38L26 30L31 42Q20 56 4 46Z', a) + P('M96 46Q100 22 80 14L75 26Q86 28 85 38L74 30L69 42Q80 56 96 46Z', a) +
      P('M8 44Q12 50 20 48L26 40L22 38Q16 44 8 44Z', d) + P('M92 44Q88 50 80 48L74 40L78 38Q84 44 92 44Z', d) +
      R(41, 74, 3, 8, d) + R(56, 74, 3, 8, d) + eye(42.5, 83, 3.4, t) + eye(57.5, 83, 3.4, t);
  });

  icon('hearthback', 'The Hearthback', '#1c2a1c', () => {
    const a = '#5a7a4a', d = '#2a3a22', l = '#c8d8a0', g = '#ffb648';
    const rim = '#8fa86a';
    return P('M32 72L14 96L36 92L46 72Z', l) + P('M68 72L66 94L86 94L84 72Z', l) + P('M88 68L99 76L88 76Z', l) +
      P('M26 74Q10 70 2 54Q2 40 14 40Q24 42 28 60Z', l) + eye(11, 49, 3, g) + S('M3 57L13 58', d, 1.8) + S('M18 62L26 66M17 68L25 71', a, 1.5) +
      P('M18 68Q22 36 54 36Q86 36 90 68Z', a) +
      P('M40 68L46 52L60 52L66 68Z', d) + P('M24 68L30 54L40 54L36 68Z', d) + P('M70 68L66 54L76 54L84 68Z', d) + P('M42 48L48 40L58 40L64 48Z', d) +
      P('M16 67L93 67L89 76L22 76Z', rim) + dots([[30, 71.5], [41, 71.5], [52, 71.5], [63, 71.5], [74, 71.5], [85, 71.5]], 1.7, d) +
      R(42, 20, 26, 20, l) + P('M37 22L55 5L73 22Z', '#b8543a') + R(63, 5, 5.5, 11, d) +
      R(47, 26, 7, 8, g) + R(58, 28, 6, 12, d) + S('M68 3Q72 7 76 4Q80 1 84 5', l, 2, 'stroke-linecap="round"');
  });

  icon('spiralking', 'The Spiral King', '#22202a', () => {
    const a = '#f0e0c8', d = '#8a3a22', w = '#ffffff', c = '#8fe8ff';
    return S('M26 64Q10 70 6 86', a, 4.5, 'stroke-linecap="round"') + S('M28 66Q20 78 20 92', d, 4.5, 'stroke-linecap="round"') + S('M32 68Q32 80 34 92', a, 4.5, 'stroke-linecap="round"') +
      S('M24 60Q8 60 4 70', d, 4.5, 'stroke-linecap="round"') + S('M36 68Q42 78 48 88', d, 4.5, 'stroke-linecap="round"') +
      C(58, 50, 34, a) +
      spin(8, 58, 50, () => P('M58 16L67 16L60 38Z', d), -70).replace(/<g/g, '<g') +
      P('M24 50Q24 64 40 72L46 52L34 38Q26 42 24 50Z', w) + P('M34 38L46 52L40 72Q48 60 44 46Z', d) +
      spiral(60, 52, 17, 1.9, d, 3.4, 2.4) + C(60, 52, 2.6, c) +
      eye(33, 56, 4.2, c) +
      P('M46 14L43 2L52 8L58 -1L64 8L73 2L70 14Z', c) + dots([[52, 11], [58, 9], [64, 11]], 1.4, d);
  });

  icon('knotmother', 'Knotmother', '#261624', () => {
    const a = '#8a2e5a', d = '#5a1e3a', l = '#f0a0b8', y = '#ffe27a';
    const A = 'M36 44C2 56 36 104 64 72', B = 'M64 44C98 56 64 104 36 72';
    return S('M36 72Q22 62 10 76Q6 86 14 92', l, 6.5, 'stroke-linecap="round"') + S('M64 72Q78 62 90 76Q94 86 86 92', a, 6.5, 'stroke-linecap="round"') +
      S(A, a, 7.5) + S(B, l, 7.5) + S('M42 85C50 84 58 80 64 72', a, 7.5) +
      S(B, d, 2.2, 'stroke-dasharray="1.6 5" stroke-linecap="round"') +
      S('M50 46L50 62', d, 7) + C(50, 64, 5.5, d) +
      P('M50 4Q78 8 76 34Q74 50 50 50Q26 50 24 34Q22 8 50 4Z', a) +
      P('M30 16Q36 8 46 8L40 18Z', l) + dots([[62, 12], [68, 20], [58, 18]], 1.8, l) +
      C(50, 32, 13, y) + P('M38 32Q50 22 62 32Q50 42 38 32Z', INK) + C(50, 32, 2.4, y);
  });

  icon('lilyking', 'The Lily King', '#18281a', () => {
    const a = '#6a9a3a', d = '#2a4a1a', l = '#d8e8a0', p = '#f078a0';
    return P('M8 84L2 94L20 92L18 80Z', a) + P('M92 84L98 94L80 92L82 80Z', a) +
      P('M10 82Q8 52 50 50Q92 52 90 82Q72 94 50 94Q28 94 10 82Z', a) +
      P('M28 80Q50 70 72 80Q62 94 50 94Q38 94 28 80Z', l) +
      C(30, 50, 10.5, a) + C(70, 50, 10.5, a) + C(30, 50, 7, l) + C(70, 50, 7, l) + R(24.5, 48.4, 11, 3.2, INK) + R(64.5, 48.4, 11, 3.2, INK) +
      S('M22 68Q50 78 78 68', d, 3, 'stroke-linecap="square"') + dots([[45, 60], [55, 60]], 1.4, d) +
      dots([[16, 72], [20, 80], [84, 72], [80, 80], [14, 64], [86, 64]], 2, d) +
      P('M38 94L36 84L41 90L44 82L47 94Z', l) + P('M62 94L64 84L59 90L56 82L53 94Z', l) +
      P('M10 32Q50 8 90 32Q50 46 10 32Z', d) + P('M50 32L74 40L66 43Z', '#18281a') + S('M50 32L20 31M50 32L36 24M50 32L62 22M50 32L80 30', a, 1.6) +
      P('M50 4L57 22L43 22Z', p) + P('M38 12L50 24L40 26Z', p) + P('M62 12L50 24L60 26Z', p) + P('M50 12L53.5 22L46.5 22Z', '#ffd0dc');
  });

  icon('palewalker', 'The Pale Walker', '#22262e', () => {
    const w = '#eeeae0', g = '#9a968c', o = '#ff6a4a', leg = 'stroke-linejoin="miter" stroke-miterlimit="6"';
    return S('M48 26L18 44L10 94', w, 4.2, leg) + S('M49 28L34 50L30 94', g, 4.2, leg) + S('M51 28L66 50L70 94', g, 4.2, leg) + S('M52 26L82 44L90 94', w, 4.2, leg) +
      S('M17 50L11 88', g, 4.2, 'stroke-dasharray="1.6 7"') + S('M83 50L89 88', g, 4.2, 'stroke-dasharray="1.6 7"') +
      dots([[18, 44], [82, 44]], 4, w) + dots([[34, 50], [66, 50]], 3.6, g) + dots([[18, 44], [82, 44], [34, 50], [66, 50]], 1.5, o) +
      P('M26 20Q50 0 74 20Q50 38 26 20Z', w) + P('M34 20Q50 10 66 20Q50 14 34 20Z', g) +
      P('M40 8L44 15L37 16Z', w) + P('M60 8L56 15L63 16Z', w) + P('M50 3L53 12L47 12Z', w) +
      S('M44 30L40 40L46 46', w, 2.6, leg) + S('M56 30L60 40L54 46', w, 2.6, leg) +
      C(50, 36, 6.5, g) + eye(50, 36, 3.6, o, '#fff0d0') +
      zig(4, 95, 8, 12, 3, '#3a4250', 2);
  });

  icon('frostwing', 'The Frostwing', '#14263a', () => {
    const a = '#bfe8f4', d = '#3a6a8a', w = '#ffffff', c = '#8fe8ff';
    const wing = P('M46 38L6 12L16 30L2 38L18 48L8 64L26 60L24 76L44 62Z', a) + P('M46 40L16 30L18 48Z', w) + P('M46 44L18 48L26 60Z', c) + S('M46 40L6 12M46 44L2 38M46 50L8 64M46 56L24 76', d, 1.6);
    return `<g transform="rotate(-14 50 50)">` + wing + `<g transform="matrix(-1 0 0 1 100 0)">${wing}</g>` +
      P('M50 10L61 36L56 68L50 98L44 68L39 36Z', d) + P('M50 30L55 44L50 62L45 44Z', c) +
      P('M50 2L60 22L50 34L40 22Z', w) + P('M44 20L48 22L46 26Z', d) + P('M56 20L52 22L54 26Z', d) +
      dots([[50, 70], [50, 78], [50, 85]], 1.6, a) + `</g>`;
  });

  icon('abyssworm', 'The Fathomless', '#1a2028', () => {
    const a = '#4a5a6c', d = '#2a3340', l = '#7f8fa0', y = '#d8f24a';
    return S('M12 88Q-6 50 22 26', d, 13) + S('M88 88Q106 50 78 26', d, 13) + S('M12 88Q-6 50 22 26', a, 13, 'stroke-dasharray="2 8"') + S('M88 88Q106 50 78 26', a, 13, 'stroke-dasharray="2 8"') +
      spin(5, 50, 52, () => P('M50 52L33 26Q50 0 67 26Z', a) + P('M50 46L42 26Q50 12 58 26Z', l) + P('M36 30L42 34L38 38Z', y) + P('M64 30L58 34L62 38Z', y) + P('M40 38L45 41L42 45Z', y) + P('M60 38L55 41L58 45Z', y) + C(50, 18, 1.8, d)) +
      C(50, 52, 12, INK) + spin(10, 50, 52, () => P('M50 40L52.4 45L47.6 45Z', y), 18) + spiral(50, 52, 6, 1.4, '#8a2a3a', 2);
  });

  // ---------------------------------------------------------------- the eighteen to come
  icon('kunwhale', 'Kun, the Sea That Swims', '#162640', () => {
    const a = '#3a5f96', d = '#243c66', l = '#e4ecdc', g = '#4f9a5a', r = '#e8452a';
    return P('M88 40L76 18L90 28L99 14L97 42Z', a) +
      P('M4 62Q6 40 40 40L72 42Q86 44 90 34L97 42Q94 58 84 62Q62 82 30 80Q8 78 4 62Z', a) +
      P('M5 66Q30 70 58 64Q44 80 28 80Q10 78 5 66Z', l) + S('M12 70Q28 73 46 70M16 75Q28 77 40 75', a, 1.4) +
      P('M40 72L52 92L58 72Z', d) + spiral(70, 56, 7, 1.5, '#6f9ad0', 2) + dots([[56, 54], [82, 52]], 1.6, '#6f9ad0') +
      eye(15, 59, 3, '#fff2b0') +
      P('M22 44Q42 24 74 44Z', g) + P('M22 44Q42 36 74 44L74 46L22 46Z', '#2f6a3c') +
      P('M27 38L32 16L37 38Z', '#2f6a3c') + P('M36 34L42 6L48 34Z', g) + P('M29 28L32 16L35 28Z', g) +
      R(55, 20, 2.6, 22, r) + R(65, 20, 2.6, 22, r) + P('M50 16L73 16L71 20.5L52 20.5Z', r) + R(53, 25, 17, 2.2, r) +
      S('M10 44Q8 30 2 28M10 44Q12 30 18 26', l, 1.8, 'stroke-linecap="round"');
  });

  icon('taotiemaw', 'The Hungering Face', '#2a2014', () => {
    const a = '#b8863a', v = '#3fa08a', d = '#3a2410', y = '#ffd86a';
    const half = P('M30 30Q4 30 6 4Q14 14 24 14Q22 22 40 26Z', a) + P('M12 12Q14 20 22 22L22 18Q16 18 12 12Z', v) +
      P('M14 28L50 28L50 54L8 54Z', a) +
      P('M16 34L42 34L40 48L20 48Z', d) + P('M19 37L39 37L37 46L22 46Z', y) + R(26, 38, 8, 7.5, d) +
      S('M10 62H18V70H13V66', v, 2.2, 'stroke-linejoin="miter"') +
      P('M14 56L22 56L18 68Z', y) + P('M24 56L32 56L28 66Z', y) + P('M34 56L42 56L38 66Z', y) + P('M43 56L50 56L50 64L47 64Z', y) +
      P('M20 92L26 92L23 80Z', y) + P('M30 92L38 92L34 78Z', y) + P('M42 92L50 92L50 80L46 78Z', y);
    return P('M6 54L94 54L86 94L14 94Z', d) + P('M30 70Q50 62 70 70L64 92L36 92Z', '#a8322a') + S('M50 68V90', d, 2) +
      half + `<g transform="matrix(-1 0 0 1 100 0)">${half}</g>` +
      P('M45 24L55 24L57 54L43 54Z', v) + P('M50 28L53 38L50 48L47 38Z', a) + dots([[46.5, 51], [53.5, 51]], 1.3, d) +
      P('M6 54L14 54L18 94L14 94Z', a) + P('M94 54L86 54L82 94L86 94Z', a);
  });

  icon('lanternwidow', 'The Lantern Widow', '#241a30', () => {
    const a = '#6a4a86', d = '#3e2a56', l = '#f0e8d0', y = '#ffc84a';
    return P('M84 58L98 40L96 60L99 80L84 68Z', d) + P('M52 30L60 16L64 28L74 18L74 34Z', d) +
      P('M14 52Q16 28 48 28Q82 28 88 62Q78 90 48 90Q22 88 16 70L40 62Z', a) +
      P('M14 52L46 60L16 70Q10 62 14 52Z', INK) +
      P('M16 53L22 54.5L18 62Z', l) + P('M24 55L30 56.5L26 64Z', l) + P('M32 57L38 58.5L35 64Z', l) +
      P('M18 69L24 67.5L21 60Z', l) + P('M27 66.5L33 65L30 59Z', l) +
      eye(40, 42, 4.4, l) + S('M56 44Q66 58 58 76', d, 2.4) + dots([[68, 48], [74, 58], [70, 70], [60, 82], [48, 82]], 2, d) +
      P('M58 60L74 56L70 66Z', d) +
      S('M48 30Q44 4 22 9', a, 3, 'stroke-linecap="round"') +
      C(19, 22, 13, '#4a3a2a') + R(13, 9, 12, 3.4, l) + P('M12 13L26 13L27.5 31L10.5 31Z', y) + R(11, 30, 16, 3.4, l) + S('M19 13V30M11.5 21.5H26.5', '#4a3a2a', 1.6) + R(17, 5.5, 4, 4, l);
  });

  icon('bellmother', 'The Drowned Bell', '#162a2a', () => {
    const a = '#5a8f80', d = '#2c5048', l = '#c8ecd4', y = '#f0c85a';
    return S('M28 60Q22 72 28 80Q32 88 26 96', l, 3, 'stroke-linecap="round"') + S('M39 60Q35 74 40 82Q43 90 39 97', y, 3, 'stroke-linecap="round"') +
      S('M61 60Q65 74 60 82Q57 90 61 97', y, 3, 'stroke-linecap="round"') + S('M72 60Q78 72 72 80Q68 88 74 96', l, 3, 'stroke-linecap="round"') +
      S('M50 58V84', d, 4) + C(50, 87, 5.5, y) +
      S('M43 12Q43 3 50 3Q57 3 57 12', y, 3.6) +
      P('M27 52Q24 12 50 10Q76 12 73 52L82 62L18 62Z', a) +
      R(26.5, 24, 47, 3.4, y) + R(25.5, 48, 49, 3.4, y) + P('M18 62L82 62L78 57L22 57Z', d) +
      dots([[34, 17], [42, 15.5], [50, 15], [58, 15.5], [66, 17]], 1.9, l) +
      S('M38 28V48M62 28V48', d, 2) + C(50, 38, 7.5, d) + spin(6, 50, 38, () => P('M50 32L52 36L48 36Z', y)) + C(50, 38, 2.2, y) +
      P('M29 33L35 33L34 37L30 37Z', l) + P('M65 33L71 33L70 37L66 37Z', l) +
      zig(22, 62, 7, 8, -3.4, d, 0) ;
  });

  icon('thousandeyes', 'The Shoal With One Mind', '#162438', () => {
    const a = '#7fa8c8', d = '#2a4a6e', w = '#ffffff', y = '#ffd84a';
    const fish = (col) => P('M50 14Q58 9 66 14Q58 19 50 14Z', col) + P('M51 14L44 10L45.5 14L44 18Z', col) + C(62, 13.4, 1, INK);
    return C(50, 50, 38, d) +
      spin(9, 50, 50, i => fish(i % 3 === 1 ? w : a), 8) +
      spin(7, 50, 50, i => `<g transform="translate(0 12)">${fish(i % 2 ? a : '#4f7aa0')}</g>`, 30) +
      dots([[26, 40], [74, 62], [36, 72], [68, 30]], 3.4, y) + dots([[26, 40], [74, 62], [36, 72], [68, 30]], 1.5, INK) +
      C(50, 50, 15, w) + C(50, 50, 10.5, y) + P('M50 40.5Q55 50 50 59.5Q45 50 50 40.5Z', INK) +
      P('M35 50Q50 30 65 50Q50 38 35 50Z', d);
  });

  icon('stormroc', 'Peng of the Squall', '#1c1c3a', () => {
    const a = '#5a5aa6', d = '#2c2c60', l = '#d8e0f4', y = '#ffe14a';
    const wing = P('M50 36Q30 10 2 14Q12 22 9 32Q20 32 18 44Q30 42 30 54Q40 50 44 62L50 54Z', a) +
      S('M44 40Q28 22 10 20M44 46Q30 34 16 36M44 52Q36 46 26 48', l, 1.8);
    return wing + `<g transform="matrix(-1 0 0 1 100 0)">${wing}</g>` +
      P('M50 20L59 40L55 64L66 92L50 80L34 92L45 64L41 40Z', d) +
      P('M50 44L54 54L50 66L46 54Z', y) +
      P('M50 6L60 24L50 38L40 24Z', l) + P('M50 26L54 32L50 44L46 32Z', y) + C(44.6, 23, 1.8, d) + C(55.4, 23, 1.8, d) +
      S('M84 44L74 62L82 62L72 86', y, 3.2, 'stroke-linejoin="miter"') + S('M16 44L26 62L18 62L28 86', y, 3.2, 'stroke-linejoin="miter"') +
      dots([[8, 80], [92, 80], [12, 66], [88, 66]], 1.4, l);
  });

  icon('boneferry', 'The Bone Ferry', '#142a2c', () => {
    const a = '#e8e0c8', d = '#9a9078', g = '#6ad8b0', s = '#2c4650';
    return S('M56 82V8', d, 3.2) + P('M58 10L90 20L82 30L92 42L84 48L88 58L58 52Z', s) + P('M66 26Q78 30 70 44Q84 36 76 24Z', g) + P('M56 8L44 12L56 16Z', g) +
      S('M36 78Q28 58 38 42', a, 3.2, 'stroke-linecap="round"') + S('M46 80Q40 58 50 40', a, 3.2, 'stroke-linecap="round"') + S('M66 80Q62 60 70 46', a, 3.2, 'stroke-linecap="round"') + S('M76 78Q74 62 82 50', a, 3.2, 'stroke-linecap="round"') +
      S('M34 60H84', d, 2.2) +
      P('M18 70Q52 82 96 62L92 76Q56 96 22 82Z', a) + S('M30 80Q56 88 88 72', d, 2, 'stroke-dasharray="3 4"') +
      P('M4 56Q4 42 17 42Q30 42 30 56Q30 64 25 67L25 74L9 74L9 67Q4 64 4 56Z', a) +
      C(11.5, 56, 4, INK) + C(22.5, 56, 4, INK) + C(11.5, 56, 1.6, g) + C(22.5, 56, 1.6, g) + P('M17 60L19 65L15 65Z', INK) + S('M12 70V74M17 70V74M22 70V74', INK, 1.4) +
      R(90, 46, 6, 8, g) + S('M93 46V40', d, 1.6) + zig(2, 96, 8, 12, 3, s, 2.2);
  });

  icon('inkempress', 'The Ink Empress', '#22183a', () => {
    const a = '#7a4aa6', d = '#3a2456', l = '#e8d0f4', y = '#f0c84a';
    const W = (x) => S(`M${x - 5} 61.5L${x - 2.5} 66L${x} 62.5L${x + 2.5} 66L${x + 5} 61.5`, INK, 2.2, 'stroke-linejoin="miter"');
    return S('M34 74Q14 76 10 60Q8 50 16 48', l, 3.4, 'stroke-linecap="round"') + S('M66 74Q86 76 90 60Q92 50 84 48', l, 3.4, 'stroke-linecap="round"') + C(16, 47, 4, l) + C(84, 47, 4, l) +
      P('M36 72L30 92L40 86L42 96L47 84L50 96L53 84L58 96L60 86L70 92L64 72Z', a) + S('M42 76V86M50 76V88M58 76V86', d, 1.6) +
      P('M50 12Q84 14 80 48Q78 60 50 60Q22 60 20 48Q16 14 50 12Z', l) +
      P('M50 14Q76 16 74 46Q72 58 50 58Q28 58 26 46Q24 16 50 14Z', a) +
      S('M32 28Q41 22 50 28Q59 34 68 28', l, 2.6) + S('M30 38Q40 32 50 38Q60 44 70 38', l, 2.6) + S('M32 48Q41 43 50 48Q59 53 68 48', l, 2.6) +
      P('M28 58Q50 50 72 58L68 74Q50 80 32 74Z', d) +
      P('M30 64Q37 56 44 64Q37 70 30 64Z', y) + P('M56 64Q63 56 70 64Q63 70 56 64Z', y) + W(37) + W(63) +
      P('M36 18L33 3L43 10L50 0L57 10L67 3L64 18Z', y) + dots([[41, 14], [50, 12], [59, 14]], 1.7, '#d8342a') +
      dots([[8, 82], [14, 90], [90, 84], [84, 92]], 1.8, d);
  });

  icon('mirrorkoi', 'The Mirror Koi', '#182838', () => {
    const w = '#f4f0e8', s = '#a8bcd0', r = '#e0352a', d = '#2a3a4a';
    return P('M64 70L28 62L40 76L22 96L46 88L68 88Z', s) + S('M58 76L34 68M58 82L30 91', w, 1.6) +
      P('M38 12L34 0L52 9Z', s) + P('M38 32L52 48L32 46Z', s) + P('M84 26L98 20L92 40Z', s) + P('M70 50L58 60L70 64Z', s) +
      P('M12 36Q12 14 40 10Q86 6 90 46Q90 76 64 86L58 72Q72 64 70 46Q68 28 44 30Q36 32 31 43Q14 50 12 36Z', w) +
      S('M66 19Q81 28 80 50', r, 12.5) + S('M73 66Q69 73 64 77', r, 7) +
      S('M40 20Q78 14 80 48Q79 68 62 78', s, 4.6, 'stroke-dasharray="4 3.4"') +
      `<g transform="rotate(-30 27 29)">` + R(21, 23, 12, 12, r, 'rx="1.6"') + S('M24 26H30V32H25.5V29', w, 1.5, 'stroke-linejoin="miter"') + `</g>` +
      C(19, 23, 2.2, d) + C(29, 42, 2.2, d) + S('M13 33Q5 31 3 22M14 40Q8 46 9 54', r, 1.7, 'stroke-linecap="round"') +
      dots([[50, 56, 2.2], [44, 62, 1.4], [14, 70, 1.6], [10, 78, 1.1]], 2, s);
  });

  icon('reefcolossus', 'The Walking Reef', '#2a1c2c', () => {
    const a = '#f07a6a', o = '#f0a84a', t = '#3fb8a8', d = '#6a3058';
    const arm = 'stroke-linecap="round" stroke-linejoin="round"';
    return S('M32 46L15 38L11 14M15 38L3 34M13 26L22 12M11 14L5 8', o, 5.6, arm) + S('M68 46L85 38L89 14M85 38L97 34M87 26L78 12M89 14L95 8', o, 5.6, arm) +
      R(33, 74, 13, 20, d) + R(54, 74, 13, 20, d) + R(31, 90, 17, 5, t) + R(52, 90, 17, 5, t) +
      P('M28 52Q26 32 50 32Q74 32 72 52L67 78L33 78Z', a) +
      S('M36 44Q42 38 48 44Q54 50 60 44Q64 40 66 46M36 56Q42 50 48 56Q54 62 62 56M38 68Q44 62 50 68Q56 74 62 68', d, 2.6, 'stroke-linecap="round"') +
      P('M22 50Q18 36 30 32L34 44Z', t) + S('M24 46L31 36M27 48L33 40', d, 1.3) +
      P('M78 50Q82 36 70 32L66 44Z', t) + S('M76 46L69 36M73 48L67 40', d, 1.3) +
      R(41, 18, 18, 16, d) + P('M32 20L68 20L62 10L38 10Z', t) + dots([[42, 15], [50, 14], [58, 15]], 1.4, d) +
      R(43.5, 24, 5, 3.6, '#bff6ee') + R(51.5, 24, 5, 3.6, '#bff6ee') + dots([[38, 84], [59, 84]], 1.6, a);
  });

  icon('rimefang', 'Rimefang', '#142238', () => {
    const w = '#e8f4fa', p = '#9ad0e8', c = '#3fd8ff', d = '#2a5a8a', body = 'M74 40Q98 54 66 64Q22 72 30 84Q40 96 86 88';
    return S(body, p, 12, 'stroke-linecap="round"') + S(body, d, 12, 'stroke-dasharray="2 7"') + S(body, w, 4.5, 'stroke-linecap="round"') +
      P('M84 84L98 80L92 90L99 96L84 94Z', w) +
      P('M72 14L90 2L82 20L97 18L84 30L94 40L76 38Z', p) +
      P('M70 26L34 30L40 46L72 46Z', c) + P('M62 32L40 35L46 42L64 42Z', '#1f5fa8') +
      P('M78 12L24 18L18 30L60 32L80 36Z', w) + P('M80 40L62 42L28 52L36 58L80 52Z', w) +
      P('M22 29L25 42L29 30Z', w) + P('M32 30L34 39L38 31Z', w) + P('M42 31L44 37L47 31.5Z', w) +
      P('M31 52L34 42L38 50Z', w) + P('M42 49L45 41L48 47Z', w) +
      P('M56 20L68 19L64 26Z', c) + S('M61 20L63 25', INK, 1.6) + P('M24 18L30 12L34 17Z', p) +
      dots([[72, 20], [74, 26]], 1.5, p) + star(12, 66, 5, p) + star(18, 12, 3.6, p) + star(8, 46, 2.6, w);
  });

  icon('xuanwu', 'Xuanwu of the Vents', '#261c18', () => {
    const a = '#3a5650', d = '#22342f', o = '#ff7a2a', g = '#8a9a94', j = '#6ad0a0';
    const snake = 'M30 92Q36 64 58 59Q86 56 88 36Q88 16 68 13';
    return P('M30 72L22 92L40 92L44 74Z', g) + P('M66 74L66 92L84 92L80 72Z', g) +
      P('M26 66Q6 56 4 68Q6 80 26 76Z', g) + eye(11, 66, 2.6, o) +
      P('M18 70L40 26L62 26L88 70Z', a) + P('M40 26L62 26L58 34L51 30L45 35Z', o) +
      S('M46 34L42 46L47 52M56 33L60 44L57 54L62 62', o, 2.6, 'stroke-linejoin="miter"') +
      P('M26 60L34 46L44 60Z', d) + P('M62 62L70 50L78 62Z', d) + P('M44 62L52 48L60 62Z', d) +
      P('M14 70L92 70L88 77L20 77Z', g) +
      S('M46 24Q42 16 48 12Q54 8 50 2', g, 2.4, 'stroke-linecap="round"') +
      S(snake, j, 6.5, 'stroke-linecap="round"') + S(snake, '#eaf8e0', 6.5, 'stroke-dasharray="1.8 6"') +
      S('M30 50Q44 38 60 42', j, 6.5, 'stroke-linecap="round"') +
      P('M72 5L50 12L72 21Q78 13 72 5Z', j) + C(65, 11.5, 1.8, o) + S('M51 12L43 10M51 12L44 15', '#e0352a', 1.5);
  });

  icon('drownedking', 'The Drowned King', '#162630', (id) => {
    const a = '#b8c8c8', d = '#5a7078', y = '#c8a03a', g = '#3a7a5a', sea = '#1c3850';
    return R(11, 38, 4.6, 26, a, 'rx="2.3"') + R(16.6, 30, 4.6, 34, a, 'rx="2.3"') + R(22.2, 33, 4.6, 31, a, 'rx="2.3"') + R(27.8, 40, 4.6, 24, a, 'rx="2.3"') +
      P('M9 60L34 60L32 92L12 92Z', a) + P('M9 70L2 58L7 56L14 64Z', a) + S('M14 68Q22 72 30 66', d, 1.8) + R(16.6, 44, 4.6, 2, y) +
      P('M40 96L40 46Q40 28 63 28Q86 28 86 46L86 96Z', a) +
      P('M40 96L40 46Q40 34 48 30L48 96Z', d) +
      P('M38 32L33 6L48 20L63 4L78 20L93 6L88 32Z', y) + R(38, 28, 50, 5, '#8a6a1c') + dots([[48, 30.5], [63, 30.5], [78, 30.5]], 2, '#3ad0c0') + dots([[33, 6], [63, 4], [93, 6]], 2.6, y) +
      R(50, 42, 30, 3, d) + C(57, 52, 5.4, INK) + C(75, 52, 5.4, INK) + C(57, 52, 2, '#bff6ff') + C(75, 52, 2, '#bff6ff') +
      P('M66 50L61 66L71 66Z', d) + R(56, 71, 20, 3, INK) +
      S('M52 74L50 82L54 88L51 96M62 76L64 86L60 94M72 76L70 84L74 92M80 74L82 84L79 92', g, 2.6, 'stroke-linejoin="miter"') +
      P('M0 84L8 80L16 84L24 80L32 84L40 80L48 84L56 80L64 84L72 80L80 84L88 80L96 84L100 82L100 100L0 100Z', sea) + zig(4, 93, 8, 11, 2.6, '#2f5878', 1.6);
  });

  icon('teethchoir', 'The Choir of Teeth', '#2a1826', () => {
    const a = '#a05a7e', m = '#7a3e60', d = '#4a2038', l = '#f0e4d0', y = '#d8a83a';
    const pipe = (x, top, col) => R(x, top, 14, 96 - top, col) + S(`M${x + 2} ${top + 12}V94`, d, 1.4) +
      C(x + 7, top, 9.4, col) + C(x + 7, top, 7.4, l) + C(x + 7, top, 5.6, d) +
      `<circle cx="${x + 7}" cy="${top}" r="4.4" fill="none" stroke="${l}" stroke-width="2.2" stroke-dasharray="1.5 1.95"/>` + C(x + 7, top, 1.5, '#e0352a') +
      dots([[x + 4, top + 15], [x + 7, top + 17], [x + 10, top + 15]], 1.3, d) +
      R(x - 1, top + 26, 16, 3, y) + P(`M${x + 3} ${top + 29}L${x + 11} ${top + 29}L${x + 7} ${top + 37}Z`, d);
    return pipe(8, 46, m) + pipe(78, 46, m) + pipe(25.5, 31, a) + pipe(60.5, 31, a) + pipe(43, 15, m) + R(4, 90, 92, 6, y) + dots([[14, 93], [32, 93], [50, 93], [68, 93], [86, 93]], 1.5, d);
  });

  icon('hermitcathedral', 'The Hermit Cathedral', '#1e2436', () => {
    const s = '#cfc6b4', r = '#4a5c86', o = '#e8703a', y = '#ffd04a', d = '#7a3418';
    return S('M40 74L28 82L26 95', o, 4.4, 'stroke-linejoin="miter"') + S('M50 76L46 86L50 96', o, 4.4) + S('M60 74L64 86L60 96', d, 4.4) + S('M70 70L78 82L76 94', d, 4.4) +
      `<g transform="rotate(-10 60 44)">` +
      R(38, 34, 46, 30, s) + P('M34 35L61 14L88 35Z', r) + P('M70 30L77 -2L84 30Z', r) + R(70, 28, 14, 6, s) + C(77, 0, 2.4, y) +
      P('M40 34L40 20L50 12L50 34Z', s) + P('M38 21L45 8L52 21Z', r) +
      C(61, 40, 7, r) + spin(6, 61, 40, () => P('M61 34.2L63 38.6L59 38.6Z', y)) + C(61, 40, 1.8, y) +
      P('M73 64L73 50Q76.5 44 80 50L80 64Z', y) + P('M42 46Q45 41 48 46L48 56L42 56Z', y) +
      S('M38 62H84', r, 2) + zig(38, 35.5, 5.75, 8, -2.6, r, 0) +
      `</g>` +
      P('M46 66Q30 52 16 62Q14 76 44 78Z', o) + P('M22 66Q32 60 42 68Q32 66 22 66Z', d) +
      P('M24 68Q2 66 3 42L12 50L14 38Q28 46 30 62Z', o) + P('M12 50L18 56L14 60Q8 54 12 50Z', d) + P('M7 48L10 52L7 54Z', s) +
      S('M30 58L28 44M37 57L38 44', o, 2.4) + eye(28, 43, 3, y) + eye(38, 43, 3, y);
  });

  icon('theveil', 'The Veil', '#0b111c', () => {
    const a = '#15123a', e = '#7a7ad0', w = '#ffffff', y = '#fff2b0';
    return C(50, 50, 36, '#55679e') + C(50, 50, 30, '#6f82b8') +
      `<g transform="rotate(-14 50 50)">` +
      S('M50 66Q54 82 46 99', a, 2.8, 'stroke-linecap="round"') +
      P('M42 24L39 8Q46 10 47 20L53 20Q54 10 61 8L58 24Q80 22 99 52Q80 48 66 62L54 70L50 80L46 70L34 62Q20 48 1 52Q20 22 42 24Z', a) +
      S('M1 52Q20 48 34 62L46 70', e, 2.2) + S('M99 52Q80 48 66 62L54 70', e, 2.2) +
      S('M24 42L36 46L33 55L44 58', e, 1) + S('M62 34L72 42L84 44', e, 1) +
      star(24, 42, 3.4, y) + star(72, 42, 4.2, w) + star(44, 58, 2.6, w) + star(56, 48, 2.2, y) +
      dots([[36, 46], [33, 55], [62, 34], [84, 44], [50, 34], [14, 48], [60, 58], [42, 32], [78, 50], [50, 66]], 1.1, w) +
      C(44, 25, 1.7, y) + C(56, 25, 1.7, y) + `</g>` + dots([[10, 12], [90, 14], [90, 88], [10, 86]], 1.2, '#8a96c8');
  });

  icon('rootmother', 'The Mangrove Mother', '#1a2a20', () => {
    const b = '#8a6a44', d = '#4a3422', g = '#5aa04a', k = '#2f6a34', y = '#ffc84a';
    const root = 'stroke-linecap="round"';
    return S('M44 54Q14 44 5 66', d, 5, root) + S('M56 58Q82 60 92 94', d, 5, root) +
      S('M44 60Q20 62 12 94', b, 5, root) + S('M47 64Q36 72 32 94', b, 5, root) + S('M53 64Q64 72 68 94', b, 5, root) + S('M50 64V94', d, 4, root) +
      P('M38 30L62 30L58 68L42 68Z', b) + P('M38 30L44 30L46 68L42 68Z', d) +
      P('M43 40L50 43L43 47Z', y) + P('M60 40L53 43L60 47Z', y) + P('M45 54L48 51L50 55L52 51L55 54L52 59L48 59Z', '#1a120c') +
      S('M24 34V46M76 34V44M16 30V38', k, 2, root) + dots([[24, 48], [76, 46], [16, 40]], 2, g) +
      P('M12 32Q4 14 26 12Q36 -2 54 6Q72 0 80 14Q98 18 88 34Q72 42 50 34Q28 42 12 32Z', g) +
      P('M22 24Q30 12 42 18Q32 20 22 24Z', k) + P('M50 14Q62 6 72 16Q60 14 50 14Z', k) + P('M62 28Q74 20 84 28Q72 26 62 28Z', k) + P('M34 30Q42 24 52 28Q42 28 34 30Z', k) +
      dots([[30, 18], [58, 20], [78, 22], [44, 10]], 1.6, '#c8e89a') + dots([[5, 66]], 3, d);
  });

  icon('mooneel', 'The Moon Eel', '#1c2444', () => {
    const w = '#e8ecf4', s = '#8a9ac4', m = '#fff0b0', k = '#e4cc7a', ring = 'M24.6 31.5A31 31 0 1 1 28.1 72';
    return C(50, 50, 20, m) + P('M50 30A20 20 0 0 1 50 70A14 20 0 0 0 50 30Z', k) + dots([[42, 42, 3], [46, 58, 2], [38, 52, 1.4]], 2, k) +
      S('M20.4 28A37 37 0 1 1 24 76', s, 3, 'stroke-dasharray="3 3"') +
      S(ring, w, 10) + S(ring, s, 10, 'stroke-dasharray="1.6 7"') +
      P('M30 68L8 80L18 82L10 94L30 86L36 76Z', w) + S('M30 74L14 82M30 80L16 90', s, 1.5) +
      P('M36 22L12 30Q6 38 14 42L36 42Q42 32 36 22Z', w) + P('M12 38L30 39L14 42Z', s) +
      eye(28, 31, 3.2, m, '#1c2444') + S('M36 22L46 14M34 24L40 12', s, 2, 'stroke-linecap="round"') +
      star(84, 14, 3.4, m) + star(90, 84, 2.6, w) + dots([[10, 12], [92, 50], [78, 92]], 1.2, w);
  });

  const ids = Object.keys(ICONS), names = {}, cache = {};
  for (const id of ids) names[id] = ICONS[id].name;
  function svg(id, size = 96) {
    const it = ICONS[id]; if (!it) return '';
    const clip = 'hbi-' + id;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" shape-rendering="geometricPrecision">` +
      `<clipPath id="${clip}"><rect width="100" height="100" rx="15"/></clipPath><g clip-path="url(#${clip})">` +
      `<rect width="100" height="100" fill="${INK}"/><circle cx="50" cy="51" r="43" fill="${it.halo}"/>` +
      it.draw(id) + `</g></svg>`;
  }
  function url(id, size = 96) {
    if (!ICONS[id]) return null;
    const key = id + '|' + size;
    return cache[key] || (cache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(id, size)));
  }
  globalThis.HushBossIcons = { has: id => Boolean(ICONS[id]), svg, url, ids, names };
})();
