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
  const amount = pick('strokes', given.amount), relief = pick('normals', given.normals);
  const api = { amount, normals: relief, on: amount > 0 || relief > 0 };
  globalThis.HushStrokes = api;
  if (!api.on) return;
  const f = v => v.toFixed(3);

  const DABS = `
#ifndef HB_STROKES
#define HB_STROKES
varying vec3 vBrushAt;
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
  T.ShaderChunk.begin_vertex = T.ShaderChunk.begin_vertex + PLACE;
  if (amount > 0) T.ShaderChunk.opaque_fragment = PAINT + T.ShaderChunk.opaque_fragment;
})();
