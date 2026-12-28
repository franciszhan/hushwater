// The stroke engine: every lit model in the game is painted, not shaded.
//
// A filter over the finished frame can only smear what the models already are. Painted animation works the other way round:
// the paint lives on the surface. Light does not fade smoothly across a form, it is laid on in a few flat steps whose edges
// are the edges of brush dabs; the shadow side is not darker paint but another colour (cooler, still saturated); every dab is
// a slightly different tone of the local colour; the lit rim of a form gets one hard graphic accent.
//
// This file does that for every material at once by rewriting three.js's own shader chunks before anything is compiled, so
// the hero, ships, animals, bosses, rocks, islands and the seabed all pass through it without being touched one by one.
//  - `common` gains a varying (`vBrushAt`: the vertex's place on its own model, in world units, so dabs stick to the model as
//    it moves and are the same size on everything) and the dab functions.
//  - `begin_vertex` writes that varying.
//  - `opaque_fragment` repaints the light of Lambert, Phong, Standard and Toon materials just before it is written out.
//  - `normal_fragment_maps` bends the surface normal dab by dab: a painted normal map. Each dab is one flat plane of the
//    brush, tilted its own way, so light falls on a smooth simple mesh in angular painted facets and the form looks cut
//    and rich where the model itself is plain. (This is the hand-painted normal map trick of painterly 3D, generated.)
// `?strokes=0` in the address turns it off; `?strokes=2` doubles it (for judging what it does). `?normals=0` leaves the
// painted normals out, `?normals=2` doubles them. A page may set `globalThis.HushStrokesOptions = { amount, normals }` first.
(() => {
  const T = globalThis.THREE;
  if (!T || !T.ShaderChunk) return;
  const query = new URLSearchParams(globalThis.location ? globalThis.location.search : ''), given = globalThis.HushStrokesOptions || {};
  const pick = (name, preset) => { const asked = query.get(name); return Math.max(0, Math.min(2, Number.isFinite(preset) ? preset : asked === null ? 1 : Number(asked) || 0)); };
  const amount = pick('strokes', given.amount), relief = pick('normals', given.normals), edges = pick('edges', given.edges), glow = pick('glow', given.glow);
  const api = { amount, normals: relief, edges, glow, on: amount > 0 || relief > 0 || edges > 0 };

  // Soft edges. Nothing real has a knife edge, and a faceted model shows every polygon. This is done in the drawing, not
  // in the model: each geometry gets, once, a smooth normal per corner (the faces round it averaged) and, per triangle,
  // its distance to every edge that is a real crease. The fragment shader then keeps the flat face in the middle and
  // rolls the normal over to the smooth one in a band along each crease, the band's width broken by the dabs, so an edge
  // reads as worn and rounded and catches the light like a chamfer. `?edges=0` turns it off, `?edges=2` doubles the band.
  const softened = new WeakSet();
  function softenGeometry(g) {
    if (softened.has(g)) return false;
    softened.add(g);
    const p0 = g.attributes.position;
    if (!p0 || g.morphAttributes.position || p0.isInterleavedBufferAttribute || p0.usage !== T.StaticDrawUsage || p0.count < 3 || p0.count > 400000) return false;
    if (g.index) { const flat = g.toNonIndexed(); g.setIndex(null); for (const name of Object.keys(flat.attributes)) g.setAttribute(name, flat.attributes[name]); }
    const p = g.attributes.position, count = p.count - p.count % 3, tris = count / 3;
    const face = new Float32Array(tris * 3), keyOf = new Int32Array(count), ids = new Map();
    let minX = Infinity, maxX = -Infinity; for (let i = 0; i < count; i++) { const x = p.getX(i); if (x < minX) minX = x; if (x > maxX) maxX = x; }
    const q = 4096 / Math.max(1e-6, maxX - minX);
    for (let i = 0; i < count; i++) { const k = Math.round(p.getX(i) * q) + ',' + Math.round(p.getY(i) * q) + ',' + Math.round(p.getZ(i) * q); let id = ids.get(k); if (id === undefined) { id = ids.size; ids.set(k, id); } keyOf[i] = id; }
    const sum = new Float32Array(ids.size * 3), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), e = new T.Vector3();
    for (let t = 0; t < tris; t++) {
      a.fromBufferAttribute(p, t * 3); b.fromBufferAttribute(p, t * 3 + 1); c.fromBufferAttribute(p, t * 3 + 2);
      n.subVectors(b, a).cross(e.subVectors(c, a));              // length = twice the area: big faces weigh more
      for (let j = 0; j < 3; j++) { const o = keyOf[t * 3 + j] * 3; sum[o] += n.x; sum[o + 1] += n.y; sum[o + 2] += n.z; }
      n.normalize(); face[t * 3] = n.x; face[t * 3 + 1] = n.y; face[t * 3 + 2] = n.z;
    }
    // Which edges are creases: the face on the other side leans more than a few degrees away.
    const edgeFace = new Map(), ek = (i, j) => { const u = keyOf[i], v = keyOf[j]; return u < v ? u * 2097152 + v : v * 2097152 + u; };
    for (let t = 0; t < tris; t++) for (let j = 0; j < 3; j++) { const k = ek(t * 3 + j, t * 3 + (j + 1) % 3), was = edgeFace.get(k); if (was === undefined) edgeFace.set(k, t); else if (was >= 0 && was !== t) edgeFace.set(k, encode(was, t)); }
    function encode(t1, t2) { const d = face[t1 * 3] * face[t2 * 3] + face[t1 * 3 + 1] * face[t2 * 3 + 1] + face[t1 * 3 + 2] * face[t2 * 3 + 2]; return d < .985 ? -1 : -3; }   // -1 crease, -3 flat
    const normal = new Float32Array(count * 3), edge = new Float32Array(count * 4);
    for (let t = 0; t < tris; t++) {
      a.fromBufferAttribute(p, t * 3); b.fromBufferAttribute(p, t * 3 + 1); c.fromBufferAttribute(p, t * 3 + 2);
      const area2 = n.subVectors(b, a).cross(e.subVectors(c, a)).length(), pts = [a, b, c];
      for (let j = 0; j < 3; j++) {
        const i = t * 3 + j, o = keyOf[i] * 3;
        // The corner's smooth normal; a corner where the faces disagree wildly keeps more of its own face.
        n.set(sum[o], sum[o + 1], sum[o + 2]).normalize().multiplyScalar(1.6).add(e.set(face[t * 3], face[t * 3 + 1], face[t * 3 + 2])).normalize();
        normal[i * 3] = n.x; normal[i * 3 + 1] = n.y; normal[i * 3 + 2] = n.z;
        // Component j: distance from this corner to the edge opposite it (0 at that edge's two corners).
        const u = (j + 1) % 3, v = (j + 2) % 3, kind = edgeFace.get(ek(t * 3 + u, t * 3 + v));
        const height = area2 / Math.max(1e-9, pts[u].distanceTo(pts[v]));
        const far = kind === -3 ? 1e4 : 0;                       // a flat neighbour is no edge at all
        for (let m = 0; m < 3; m++) { edge[(t * 3 + m) * 4 + j] = (m === j ? height : 0) + far; edge[(t * 3 + m) * 4 + 3] = Math.sqrt(area2 * .5); }
      }
    }
    g.setAttribute('normal', new T.BufferAttribute(normal, 3));
    g.setAttribute('aEdge', new T.BufferAttribute(edge, 4));
    return true;
  }
  // Soften every flat-shaded mesh under `root` that has not been done; `budget` is how many milliseconds it may take
  // (the rest is done on a later call). Returns how many geometries it did.
  api.soften = (root, budget = 6) => {
    if (!(edges > 0) || !root) return 0;
    const start = performance.now(); let done = 0;
    root.traverse(o => {
      if (!o.isMesh || !o.geometry || softened.has(o.geometry) || performance.now() - start > budget) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (!mats.some(m => m && (m.flatShading || m.userData.hbSoft) && (m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial || m.isMeshToonMaterial))) return;
      if (!softenGeometry(o.geometry)) return;
      done++;
      for (const m of mats) if (m && m.flatShading) { m.flatShading = false; m.userData.hbSoft = true; m.defines = Object.assign(m.defines || {}, { HB_SOFT: 1 }); m.needsUpdate = true; }
    });
    return done;
  };
  globalThis.HushStrokes = api;
  if (!api.on) return;
  const f = v => v.toFixed(3);

  const DABS = `
#ifndef HB_STROKES
#define HB_STROKES
varying vec3 vBrushAt;
#ifdef HB_SOFT
varying vec4 vEdge;
#endif
float hbH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// One coat of overlapping dabs. x: the flat tone of the dab that was laid last over this point (0..1, .5 where the ground
// coat shows); y: the bristle streak inside it (-1..1); z: 1 inside a dab.
vec3 hbDabs(vec2 p, float seed) {
  vec2 cell = floor(p), at = p - cell;
  float top = -1., tone = .5, hair = 0., hit = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), c = cell + o;
    float h1 = hbH(c + seed), h2 = hbH(c * 1.7 + seed + 7.3), h3 = hbH(c * 2.3 + seed + 19.1), h4 = hbH(c * .9 + seed + 31.7);
    // Dabs follow a slow flow over the form, each with its own scatter.
    float lean = sin(c.x * .37 + seed) * 1.1 + cos(c.y * .29 - seed) * 1.1 + (h3 - .5) * 1.3;
    vec2 d = at - (o + vec2(h1, h2));
    float ca = cos(lean), sa = sin(lean);
    vec2 l = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
    float lane = floor(l.y * 15.);
    // The bristles run out at different lengths, so a dab ends ragged.
    float reach = .80 + h4 * .34 + (hbH(vec2(lane, h1 * 91.)) - .5) * .24;
    if (abs(l.x) < reach && abs(l.y) < .30 + h3 * .17 && h4 > top) {
      top = h4; tone = h2; hit = 1.;
      hair = hbH(vec2(lane, h1 * 57.)) * 2. - 1.;
    }
  }
  return vec3(tone, hair, hit);
}
#endif
`;

  const PLACE = `
#ifdef HB_STROKES
{
  float hbS = length(modelMatrix[0].xyz);
  vec3 hbO = vec3(0.);
  #ifdef USE_INSTANCING
    hbS *= length(instanceMatrix[0].xyz);
    hbO = instanceMatrix[3].xyz * .731;
  #endif
  vBrushAt = position * hbS + hbO;
  #ifdef HB_SOFT
    vEdge = aEdge * hbS;
  #endif
}
#endif
`;

  const k = amount;
  const PAINT = `
#if defined(HB_STROKES) && (defined(LAMBERT) || defined(PHONG) || defined(STANDARD) || defined(TOON))
{

  // Light in steps. How much of this point's light comes straight from the sun, against what the sky gives it, is cut
  // into bands six tenths of a stop apart; each dab shifts the cut, so a band ends along the edges of dabs.
  vec3 hbD = reflectedLight.directDiffuse, hbI = reflectedLight.indirectDiffuse;
  float hbDir = dot(hbD, vec3(.30, .59, .11)), hbAmb = dot(hbI, vec3(.30, .59, .11)) + 1e-4;
  float hbX = hbDir / hbAmb, hbV = log2(1. + hbX) / .6 + (hbTone - .5) * ${f(1.1 * Math.min(k, 1.4))};
  float hbW = clamp(fwidth(hbV) * .8, .02, .25), hbF = fract(hbV + .5);
  float hbBand = max(floor(hbV + .5) + smoothstep(1. - hbW, 1., hbF), 0.);
  vec3 hbDnew = hbD * ((exp2(hbBand * .6) - 1.) / max(hbX, 1e-3));
  hbDnew = min(hbDnew, hbD * 3. + hbI * 1.2);
  // The shadow side is another colour, not darker paint: cooler, and it keeps its strength.
  float hbShade = 1. - smoothstep(0., 1.6, hbBand);
  vec3 hbInew = hbI * mix(vec3(1.), vec3(.86, .93, 1.20), hbShade * ${f(.55 * Math.min(k, 1.5))});
  outgoingLight += (hbDnew - hbD) * ${f(.72 * Math.min(k, 1.3))} + (hbInew - hbI);
  // In the shade the local colour is pushed, so shadows stay rich instead of going grey.
  float hbGrey = dot(outgoingLight, vec3(.30, .59, .11));
  outgoingLight = max(mix(vec3(hbGrey), outgoingLight, 1. + hbShade * ${f(.22 * k)}), 0.);

  // Every dab is its own mix: a little lighter or darker, a little warmer or cooler, streaked by the bristles.
  float hbTemp = hbSmall.x * hbFine + hbBig.x * (1. - hbFine);
  outgoingLight *= (1. + (hbTone - .5) * ${f(.30 * k)} + hbHair * ${f(.035 * k)}) * mix(vec3(1.035, 1., .955), vec3(.96, 1., 1.045), hbTemp);

  #ifdef HB_WET
  ${glow > 0 ? `{
    // Small lights on what lives under water: sparse points that show as the daylight goes, down deep or at night.
    vec2 hbC = floor(hbUv / 2.6), hbQ = fract(hbUv / 2.6) - .5 - (vec2(hbH(hbC + 9.), hbH(hbC + 13.)) - .5) * .56;
    float hbLit = step(.915, hbH(hbC + 5.)) * smoothstep(.17, .05, length(hbQ)) * smoothstep(3., 7., 2.6 / hbPx);
    float hbDim = (1. - smoothstep(.06, .34, dot(outgoingLight, vec3(.30, .59, .11)))) * smoothstep(-5., -22., vWp.y);   // only what is well under water
    outgoingLight += mix(vec3(.30, 1., .82), vec3(1., .78, .34), step(.7, hbH(hbC + 21.))) * hbLit * hbDim * (.75 + .25 * sin(hbH(hbC + 3.) * 40.)) * ${f(1.5 * glow)};
  }` : ''}
  #endif
  // One hard accent where a form turns away on its lit side.
  #if NUM_DIR_LIGHTS > 0
  {
    float hbRim = 1. - abs(dot(normal, normalize(vViewPosition)));
    float hbEdge = smoothstep(.70, .76, hbRim + (hbTone - .5) * .16) * smoothstep(.05, .45, dot(normal, directionalLights[0].direction)) * step(.5, hbBand);
    outgoingLight += mix(diffuseColor.rgb, vec3(1.), .45) * directionalLights[0].color * hbEdge * ${f(.055 * k)};
  }
  #endif
}
#endif
`;

  // The coats of paint at this fragment, worked out once (before the light is) and used twice: to bend the normal, and
  // later to step and tint the light.
  const COATS = `
#ifdef HB_STROKES
  // The facet this fragment lies on decides which way the paint is projected onto it.
  vec3 hbFx = dFdx(vBrushAt), hbFy = dFdy(vBrushAt);
  vec3 hbG = abs(cross(hbFx, hbFy));
  vec2 hbUv = hbG.y >= hbG.x && hbG.y >= hbG.z ? vBrushAt.xz : (hbG.x >= hbG.z ? vBrushAt.zy + 37. : vBrushAt.xy + 91.);
  float hbPx = max(length(fwidth(hbUv)), 1e-4);
  // Two coats: broad dabs for the masses, small ones for what is seen close. A coat too fine for the screen is left off.
  vec3 hbBig = hbDabs(hbUv / 10.5, 3.), hbSmall = hbDabs(hbUv / 3.6 + 40., 11.);
  float hbFine = smoothstep(4., 9., 3.6 / hbPx), hbBroad = smoothstep(3., 8., 10.5 / hbPx);
  float hbTone = .5 + ((hbBig.x - .5) * .62 * hbBroad + (hbSmall.x - .5) * .38 * hbFine) * ${f(Math.min(1, amount))};
  float hbHair = hbBig.y * .6 * hbBroad + hbSmall.y * .4 * hbFine;
  #ifdef HB_SOFT
  {
    // Flat in the middle of a face, rolled over to the smooth normal in a ragged band along each crease.
    vec3 hbFace = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    float hbNear = min(vEdge.x, min(vEdge.y, vEdge.z));
    // The band is a third of the face, but never wider than a hand's breadth on a big wall.
    float hbBand = min(vEdge.w * .42, ${f(5.5 * edges)}) * (.6 + hbBig.x * .8) + hbPx * 1.2;
    float hbRoll = 1. - smoothstep(0., hbBand, hbNear + (hbSmall.x - .5) * hbBand * .5 * hbFine);
    normal = normalize(mix(hbFace, normal, hbRoll * hbRoll * (3. - 2. * hbRoll) * .96));
  }
  #endif
  ${relief > 0 ? `{
    // The painted normal map: every dab is one flat plane of the brush and leans its own way.
    vec3 hbT = normalize(cross(normal, vec3(.13, .97, .21))), hbB = cross(normal, hbT);
    float hbA1 = hbBig.x * 43.7, hbA2 = hbSmall.x * 61.3;
    vec2 hbLean = vec2(cos(hbA1), sin(hbA1)) * (.25 + .75 * fract(hbBig.x * 7.31)) * hbBig.z * hbBroad * ${f(.46 * relief)}
      + vec2(cos(hbA2), sin(hbA2)) * (.25 + .75 * fract(hbSmall.x * 5.17)) * hbSmall.z * hbFine * ${f(.26 * relief)};
    // Along the bristles the paint stands in fine ridges.
    hbLean += vec2(hbHair, -hbHair) * ${f(.035 * relief)};
    normal = normalize(normal + hbT * hbLean.x + hbB * hbLean.y);
  }` : ''}
#endif
`;
  T.ShaderChunk.normal_fragment_maps = T.ShaderChunk.normal_fragment_maps + COATS;
  T.ShaderChunk.common = T.ShaderChunk.common + DABS;
  T.ShaderChunk.uv_pars_vertex = T.ShaderChunk.uv_pars_vertex + '\n#ifdef HB_SOFT\nattribute vec4 aEdge;\n#endif\n';
  T.ShaderChunk.begin_vertex = T.ShaderChunk.begin_vertex + PLACE;
  if (amount > 0) T.ShaderChunk.opaque_fragment = PAINT + T.ShaderChunk.opaque_fragment;
})();
