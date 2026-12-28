// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can a luminous world and unreachable creatures make quiet fishing enticing?
// 3D renderer: a tilted camera over clear shallow water, modelled boat and rocks, painted creatures swimming beneath.

(() => {
  'use strict';
  const T = globalThis.THREE;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const randomAt = (x, y) => {
    const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return value - Math.floor(value);
  };
  // What each charted water is like: chlorophyll (greens the water), silt (milky and bright), abyss (clear, dark, deep), and its usual depth.
  // These are blurred into one another over hundreds of metres, so a traveller never crosses a line.
  const WATERS = {
    shelf: [.15, .10, 0, 52], kelp: [1, .05, 0, 70], shoal: [.25, 1, 0, 30],
    current: [0, 0, .55, 190], trench: [0, 0, 1, 420],
    reef: [.03, .34, 0, 36], mangrove: [.85, .6, 0, 34], ice: [0, .55, .3, 150],
    // Cinderwater (dark, over black sand), Reedmere (a tea-green shallow), The Sunken Stair (a clear blue chasm).
    volcano: [0, .10, .45, 120], marsh: [.80, .45, 0, 20], canyon: [0, 0, .45, 250]
  };
  // Four waters also shape the bed, the stone and the surface, so each has a weight of its own (0..1), blurred with the rest.
  // They travel in a second texture: r Cinderwater, g Reedmere, b The Sunken Stair, a Frostmere.
  const CLIMES = { volcano: 0, marsh: 1, canyon: 2, ice: 3 };
  // Debug switch, read once: Hushwater.html?verify&biome=volcano (or marsh, canyon, ice, or any id in WATERS) makes the
  // renderer treat every place as that water, whatever world.biomeAt says. It does nothing without ?verify, and it only
  // changes the look: the rules in world.js still spawn what they would have.
  // ?verify&hour=.8 holds the clock at one hour of the day (0 to 1), for looking at dusk or night.
  const HOUR = (() => { try { const v = new URLSearchParams(globalThis.location?.search || '').get('hour'); return v === null || v === '' ? NaN : Number(v); } catch (error) { return NaN; } })();
  const FORCED = (() => {
    try {
      const query = new URLSearchParams(globalThis.location?.search || ''), id = query.get('biome');
      return query.has('verify') && id && Object.prototype.hasOwnProperty.call(WATERS, id) ? id : null;
    } catch (error) { return null; }
  })();
  const biomeOf = (world, x, z) => FORCED || world.biomeAt(x, z);
  const ZN = 40, ZCELL = 110;
  const SUN = new T.Vector3(.58, .68, -.45).normalize();
  const zonePixels = new Uint8Array(ZN * ZN * 4), climePixels = new Uint8Array(ZN * ZN * 4);
  const zoneTexture = new T.DataTexture(zonePixels, ZN, ZN, T.RGBAFormat);
  const climeTexture = new T.DataTexture(climePixels, ZN, ZN, T.RGBAFormat);
  zoneTexture.magFilter = zoneTexture.minFilter = climeTexture.magFilter = climeTexture.minFilter = T.LinearFilter;
  // The sun engine's two shared values: uSunTint = the sun's colour and how much of it gets through (a);
  // uSunDown = how far sideways its light travels per unit of depth once it has bent into the water (xy), and the same strength (z).
  const shared = { uSunTint: { value: new T.Vector4(1, .92, .78, 1) }, uSunDown: { value: new T.Vector3(.33, -.52, 1) }, uStorm: { value: 0 }, uTime: { value: 0 }, uWind: { value: new T.Vector3(.8, .6, .5) }, uBoat: { value: new T.Vector3() },
    uZones: { value: zoneTexture }, uClimes: { value: climeTexture }, uZoneBox: { value: new T.Vector4(0, 0, 1, 1) } };

  const noiseGLSL = `
    float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
    }
    float fbm2(vec2 p) { return vnoise(p)*.58 + vnoise(p*2.1+17.3)*.28 + vnoise(p*4.4+41.7)*.14; }
    float lightNet(vec2 uv, float t) {
      vec2 p = mod(uv*6.2831853,6.2831853)-250.;
      vec2 i = p;
      float c = 1.;
      for(int n = 0; n < 4; n++) {
        float tt = t*(1.-(3.5/float(n+1)));
        i = p + vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));
        c += 1./length(vec2(p.x/(sin(i.x+tt)/.005),p.y/(cos(i.y+tt)/.005)));
      }
      c = 1.17-pow(c/4.,1.4);
      return pow(abs(c),8.);
    }`;

  // Anything that can sit below the waterline is tinted by the water above it and lit by moving light nets.
  function aquatic(material, { bed = false, sway = false, swim = false, shoal = false, rock = false, moss = false, extra = null } = {}) {
    material.customProgramCacheKey = () => `aquatic-${bed}-${sway}-${swim}-${shoal}-${rock}-${moss}-${extra?.key || ''}`;
    if (!bed && !rock && !moss) material.defines = Object.assign(material.defines || {}, { HB_WET: 1 });   // may carry small lights (strokes3d.js)
    material.onBeforeCompile = shader => {
      shader.uniforms.uTime = shared.uTime;
      shader.uniforms.uZones = shared.uZones;
      shader.uniforms.uClimes = shared.uClimes;
      shader.uniforms.uZoneBox = shared.uZoneBox;
      shader.uniforms.uSunTint = shared.uSunTint;
      shader.uniforms.uSunDown = shared.uSunDown;
      shader.uniforms.uBoat = shared.uBoat;
      if (swim) { shader.uniforms.uSwim = material.userData.swim; shader.uniforms.uFlap = material.userData.flap; }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform float uTime;\nuniform vec3 uBoat;' + (swim ? '\nuniform vec4 uSwim;\nuniform float uFlap;' : ''))
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          ${swim ? `{
            // A travelling wave down the spine drives the body; anything wide of the spine beats like a fin or wing.
            float along = position.x/uSwim.w + .5;
            float tailward = pow(clamp(1.-along,0.,1.),1.5);
            float stroke = uSwim.x + uTime*uSwim.y;
            float span = abs(position.z)/uSwim.w;
            if(uFlap < 0.) {
              transformed.y += sin(stroke - along*4.2) * uSwim.z * (.10+tailward*1.3);
              transformed.y += sin(stroke - 1.2) * span*span*uSwim.w*.10;
            } else {
              transformed.z += sin(stroke - along*5.5) * uSwim.z * (.12+tailward);
              transformed.y += sin(stroke*.8 - along*2.2) * span*span*uSwim.w*uFlap;
            }
          }` : ''}
          ${sway ? `#ifdef USE_INSTANCING
            float swayPhase = uTime*1.25 + instanceMatrix[3].x*.045 + instanceMatrix[3].z*.031;
            float bend = position.y*position.y*.0045;
            transformed.x += sin(swayPhase + position.y*.06)*bend;
            transformed.z += cos(swayPhase*.8 + position.y*.05)*bend*.6;
          #endif` : ''}`)
        .replace('#include <project_vertex>', shoal ? `
          // Small reef fish: each circles its own rock, bobs, flicks its tail, and darts aside when the hull comes near.
          float fishId = float(gl_InstanceID);
          float seedA = fract(sin(fishId*12.9898)*43758.5453), seedB = fract(sin(fishId*78.233)*12543.21);
          vec3 home = instanceMatrix[3].xyz;
          float lap = (.30+seedA*.45)*(seedB > .5 ? 1. : -1.);
          float bearing = seedA*6.2831 + uTime*lap;
          float orbit = 6. + seedB*17.;
          vec3 spot = home + vec3(cos(bearing)*orbit,sin(uTime*.7+seedA*9.)*2.4,sin(bearing)*orbit*.8);
          vec2 fromHull = spot.xz - uBoat.xy;
          spot.xz += normalize(fromHull+vec2(.001)) * smoothstep(80.,12.,length(fromHull))*40.;
          float heading = bearing + (lap > 0. ? 1.5708 : -1.5708);
          vec3 body = transformed;
          body.z += sin(uTime*11.+seedA*20.+body.x*2.4)*.16*(1.-body.x);
          body *= length(instanceMatrix[0].xyz);
          float hc = cos(heading), hs = sin(heading);
          vec3 swimAt = spot + vec3(body.x*hc - body.z*hs,body.y,body.x*hs + body.z*hc);
          vWp = swimAt;
          vec4 mvPosition = viewMatrix * vec4(swimAt,1.);
          gl_Position = projectionMatrix * mvPosition;` : `#include <project_vertex>
          vec4 aquaWorld = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            aquaWorld = instanceMatrix * aquaWorld;
          #endif
          vWp = (modelMatrix * aquaWorld).xyz;${bed ? `
          #ifdef HB_STROKES
            vBrushAt = vWp;
          #endif` : ''}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nuniform float uTime;\nuniform sampler2D uZones;\nuniform sampler2D uClimes;\nuniform vec4 uZoneBox;\nuniform vec3 uSunDown;\nuniform vec4 uSunTint;\n${noiseGLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Which of the four shaping waters this is (cinder, mire, stair, frost), and any light it gives off itself.
          vec4 zClime = texture2D(uClimes,(vWp.xz-uZoneBox.xy)/uZoneBox.zw);
          vec3 aquaGlow = vec3(0.);
          ${bed ? `
            float patchA = fbm2(vWp.xz*.011);
            float patchB = fbm2(vWp.xz*.043+9.);
            vec3 sandTone = vec3(.46,.53,.42);
            vec3 mossTone = vec3(.05,.30,.20);
            vec3 siltTone = vec3(.04,.15,.13);
            diffuseColor.rgb = mix(mix(sandTone,mossTone,smoothstep(.34,.58,patchA)),siltTone,smoothstep(.50,.74,patchB)*.65);
            // Sand lies combed into ripples; shell grit gathers in pale drifts; coralline crust blotches the open floor in
            // rose and ochre; dark weed fills the hollows of the mossy ground.
            float sandy = 1.-smoothstep(.34,.58,patchA);
            float comb = sin(dot(vWp.xz,vec2(.31,.24)) + vnoise(vWp.xz*.018)*9. + vnoise(vWp.xz*.07)*2.);
            diffuseColor.rgb *= 1. + comb*.11*sandy;
            float grit = smoothstep(.78,.90,vnoise(vWp.xz*.95+3.))*smoothstep(.35,.6,vnoise(vWp.xz*.06+70.));
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.88,.86,.76),grit*.6);
            float crust = smoothstep(.60,.78,fbm2(vWp.xz*.027+120.));
            vec3 crustTone = mix(vec3(.66,.34,.38),vec3(.74,.54,.24),vnoise(vWp.xz*.012+5.));
            diffuseColor.rgb = mix(diffuseColor.rgb,crustTone*(.7+vnoise(vWp.xz*.3)*.5),crust*.6*sandy);
            float weed = smoothstep(.55,.75,vnoise(vWp.xz*.16+33.))*smoothstep(.45,.7,patchA);
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.02,.16,.10),weed*.55);
            diffuseColor.rgb *= .86 + vnoise(vWp.xz*.35)*.22;
            vec3 bedUp = inverseTransformDirection(normalize(vNormal),viewMatrix);
            if(zClime.g > .01) {
              // Reedmere: peat and mud, darker in the hollows, with a skin of pale leaf litter.
              vec3 mud = mix(vec3(.23,.19,.10),vec3(.09,.12,.055),smoothstep(.30,.62,patchA));
              mud = mix(mud,vec3(.36,.33,.18),smoothstep(.62,.80,vnoise(vWp.xz*.19+12.))*.45);
              diffuseColor.rgb = mix(diffuseColor.rgb,mud*(.78+vnoise(vWp.xz*.4)*.4),zClime.g*.88);
            }
            if(zClime.b > .01) {
              // The Sunken Stair: pale sand on the treads; the risers show the sandstone in its beds, cream over rust over ochre.
              float steep = 1.-smoothstep(.62,.93,bedUp.y);
              float course = vWp.y*.075 + vnoise(vWp.xz*.010)*1.4 + vnoise(vWp.xz*.06)*.18;
              float layer = fract(course);
              vec3 beds = mix(vec3(.80,.50,.28),vec3(.94,.80,.58),smoothstep(.15,.45,layer));
              beds = mix(beds,vec3(.58,.27,.18),smoothstep(.70,.86,layer));
              beds *= 1. - .35*smoothstep(.06,0.,abs(layer-.5)) - .25*smoothstep(.04,0.,layer);
              vec3 tread = vec3(.86,.77,.58)*(.86+comb*.08+vnoise(vWp.xz*.3)*.14);
              diffuseColor.rgb = mix(diffuseColor.rgb,mix(tread,beds*(.82+vnoise(vWp.xz*.11)*.3),clamp(steep*1.2+.12,0.,1.)),zClime.b*.92);
            }
            if(zClime.a > .01) diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.60,.69,.76)*(.82+vnoise(vWp.xz*.05)*.3),zClime.a*.5);
            if(zClime.r > .01) {
              // Cinderwater: black basalt sand over pillow lava, grey ash in drifts, and seams that are still alight.
              float pillow = vnoise(vWp.xz*.085+7.)*.6 + vnoise(vWp.xz*.23)*.4;
              vec3 basalt = vec3(.050,.052,.062)*(.55+pillow*1.0);
              basalt *= 1. - .5*smoothstep(.07,0.,abs(vnoise(vWp.xz*.085+7.)-.5));
              basalt = mix(basalt,vec3(.17,.15,.13),smoothstep(.60,.80,vnoise(vWp.xz*.028+90.))*.55);
              diffuseColor.rgb = mix(diffuseColor.rgb,basalt,zClime.r*.95);
              float heat = smoothstep(.56,.80,fbm2(vWp.xz*.0075+210.));
              float crack = smoothstep(.040,0.,abs(vnoise(vWp.xz*.045+3.)-.5)) + smoothstep(.030,0.,abs(vnoise(vWp.xz*.12+50.)-.5))*.5;
              float pulse = .74 + .26*sin(uTime*.9+vnoise(vWp.xz*.02)*9.);
              aquaGlow += (vec3(1.,.30,.03)*crack*1.5 + vec3(.50,.09,.01)*heat*.30)*heat*zClime.r*pulse;
            }` : ''}
          ${rock ? `{
            // Worn stone: mottled, seamed, furred with algae where it faces up underwater, sun-bleached above, dark where it is wet.
            vec3 facing = inverseTransformDirection(normalize(vNormal),viewMatrix);
            vec2 across = vWp.xz + vWp.y*vec2(.8,-.6);
            float mottle = fbm2(across*.055), fleck = vnoise(across*.21+5.);
            float seam = smoothstep(.055,0.,abs(vnoise(across*.047+31.)-.5));
            float up = smoothstep(.30,.88,facing.y), dry = smoothstep(-1.,5.,vWp.y);
            diffuseColor.rgb *= (.66+mottle*.62)*(1.-seam*.30);
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.09,.29,.16)*(.65+fleck*.8),up*smoothstep(.28,.68,mottle)*.72*(1.-dry));
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.60,.43,.22)*(.8+mottle*.4),up*smoothstep(.50,.78,fbm2(across*.034+60.))*.34);
            diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.28,1.16,.98),dry);
            diffuseColor.rgb *= 1. - .48*smoothstep(4.5,1.,vWp.y+fleck*2.)*smoothstep(-4.,-.5,vWp.y);
            if(zClime.b > .01) {
              // Sandstone in level beds, whatever the stone was.
              float layer = fract(vWp.y*.075 + vnoise(vWp.xz*.010)*1.4 + mottle*.3);
              vec3 beds = mix(vec3(.80,.50,.28),vec3(.94,.80,.58),smoothstep(.15,.45,layer));
              beds = mix(beds,vec3(.58,.27,.18),smoothstep(.70,.86,layer));
              beds *= (1. - .35*smoothstep(.06,0.,abs(layer-.5)))*(.74+mottle*.5)*(1.-seam*.25);
              diffuseColor.rgb = mix(diffuseColor.rgb,mix(beds,diffuseColor.rgb,up*.35),zClime.b*.85);
            }
            if(zClime.a > .01) diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.86,.93,.97),zClime.a*up*dry*.8);
            if(zClime.r > .01) {
              // Basalt: near black, glassy on the faces, and split by cracks with the fire still in them.
              vec3 basalt = vec3(.070,.068,.078)*(.50+mottle*1.0)*(1.+dry*.5);
              diffuseColor.rgb = mix(diffuseColor.rgb,basalt,zClime.r*.92);
              float vein = smoothstep(.060,0.,abs(vnoise(across*.047+31.)-.5)) + smoothstep(.045,0.,abs(vnoise(across*.13+8.)-.5))*.5;
              float hot = smoothstep(.36,.66,fbm2(across*.019+77.));
              aquaGlow += vec3(1.,.32,.04)*vein*hot*zClime.r*1.7*(.72+.28*sin(uTime*1.1+mottle*12.));
            }
          }` : ''}
          ${moss ? `{
            float clump = fbm2(vWp.xz*.075+vWp.y*.05), leaf = vnoise(vWp.xz*.42+vWp.y*.3);
            vec3 facing = inverseTransformDirection(normalize(vNormal),viewMatrix);
            diffuseColor.rgb = mix(vec3(.035,.125,.060),diffuseColor.rgb,smoothstep(.25,.62,clump*.7+facing.y*.25));
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.42,.58,.13),smoothstep(.58,.82,leaf)*smoothstep(.4,.95,facing.y)*.6);
          }` : ''}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          float below = max(0.,-vWp.y);
          if(below > 0.) {
            // The water column. Pure water eats red first; plankton greens it; silt makes it milky and bright; peat stains it like tea.
            // Scattering by particles is what hides things: contrast falls off exponentially with the water in between.
            vec4 zone = texture2D(uZones,(vWp.xz-uZoneBox.xy)/uZoneBox.zw);
            float chl = zone.r, silt = zone.g, abyss = zone.b;
            float tea = smoothstep(.60,.82,vnoise(vWp.xz*.00055+vec2(41.,13.)));
            float strange = smoothstep(.62,.82,vnoise(vWp.xz*.00042+vec2(7.3,2.1))) * smoothstep(800.,1700.,length(vWp.xz));
            vec3 absorb = vec3(.026,.0090,.0058) + chl*vec3(.010,-.002,.016) + tea*vec3(-.006,.006,.022) + strange*vec3(-.012,.010,-.002);
            float deepness = smoothstep(.16,.50,zone.a);
            float murk = .0040 + chl*.007 + silt*.009 + tea*.012 + deepness*.013 - abyss*.004 + strange*.006;
            vec3 hazeNear = vec3(.003,.235,.325);
            hazeNear = mix(hazeNear,vec3(.030,.270,.070),chl);
            hazeNear = mix(hazeNear,vec3(.10,.42,.38),silt);
            hazeNear = mix(hazeNear,vec3(.055,.050,.012),tea*.8);
            hazeNear = mix(hazeNear,vec3(.075,.028,.11),strange);
            vec3 hazeFar = mix(vec3(.002,.036,.098),vec3(.004,.026,.090),abyss);   // deep things sink into blue, never into black
            hazeFar = mix(hazeFar,hazeNear*.16,max(chl,max(tea,strange))*.7);
            // Where this water's sunlight came in through the surface: the bent sun is followed back up from here, so the light
            // nets and the shafts lean the way the sun really stands, and slide over the bed as the day turns.
            vec2 sunIn = vWp.xz + uSunDown.xy*below;
            vec2 sunWay = normalize(uSunDown.xy + vec2(.0001,0.)), sunAcross = vec2(-sunWay.y,sunWay.x);
            float beams = smoothstep(.46,.82, vnoise(vec2(dot(sunIn,sunAcross)*.020,dot(sunIn,sunWay)*.0042)+vec2(uTime*.045,-uTime*.02))*.72
              + vnoise(vec2(dot(sunIn,sunAcross)*.055,dot(sunIn,sunWay)*.010)-uTime*.035)*.28);
            beams *= uSunDown.z*smoothstep(3.,30.,below);
            float shaft = (.80 + .40*vnoise(vec2(dot(vWp.xz,vec2(.8,.6))*.006-uTime*.04,vWp.z*.0012+3.)))*(1. + beams*.6);
            // Cinderwater is dark with ash, teal going to black. Reedmere is steeped like tea. The Sunken Stair is so clear and
            // blue that the steps can be counted on the way down, with the light standing in it in shafts. Frostmere is milky.
            float zCinder = zClime.r, zMire = zClime.g, zStair = zClime.b, zFrost = zClime.a;
            absorb += zCinder*vec3(.004,.006,.008) + zMire*vec3(-.004,.005,.022) + zStair*vec3(.002,-.0034,-.0022);
            murk = max(.0012,murk + zCinder*.008 + zMire*.010 - zStair*.0125);
            hazeNear = mix(hazeNear,vec3(.012,.062,.066),zCinder*.9);
            hazeNear = mix(hazeNear,vec3(.090,.118,.030),zMire*.85);
            hazeNear = mix(hazeNear,vec3(.010,.185,.43),zStair*.85);
            hazeNear = mix(hazeNear,vec3(.17,.41,.47),zFrost*.35);
            hazeFar = mix(hazeFar,vec3(.003,.011,.013),zCinder*.9);
            hazeFar = mix(hazeFar,vec3(.003,.046,.175),zStair*.85);
            shaft = mix(shaft,.50 + 1.0*smoothstep(.30,.74,vnoise(vec2(dot(vWp.xz,vec2(.8,.6))*.011-uTime*.05,vWp.z*.0022+3.))),zStair);
            vec2 netAt = sunIn + 14.*vec2(vnoise(sunIn*.008),vnoise(sunIn*.008+19.));
            float net = lightNet(netAt/210.,uTime*.42)*1.0 + lightNet(vec2(netAt.y,-netAt.x)/127.+.37,uTime*.58)*.5;
            if(!(net < 3.)) net = 0.;   // the ripple sum can run away to infinity on a seam; an unreadable value is no light
            net *= exp(-below*.016) * smoothstep(0.,6.,below) * (.22 + .78*uSunDown.z) * (1. + beams*.8);
            vec3 seen = gl_FragColor.rgb * (1. + .32*exp(-below*.035)*uSunDown.z + beams*.22) + gl_FragColor.rgb*mix(vec3(1.),uSunTint.rgb*vec3(1.06,1.08,1.07),.8)*net*3.5;
            vec3 through = exp(-below*(absorb+murk));
            vec3 haze = mix(hazeNear,hazeFar,1.-exp(-below*.011)) * shaft;
            gl_FragColor.rgb = seen*through + haze*(1.-through);
            // Nothing leaves here that is not a colour: a runaway value would be smeared into black blots by the paint pass.
            if(!(gl_FragColor.r >= 0. && gl_FragColor.r < 8.)) gl_FragColor.r = haze.r;
            if(!(gl_FragColor.g >= 0. && gl_FragColor.g < 8.)) gl_FragColor.g = haze.g;
            if(!(gl_FragColor.b >= 0. && gl_FragColor.b < 8.)) gl_FragColor.b = haze.b;
          }
          // What is alight is not lit from above, so the water takes far less of it: lava shows through the dark.
          gl_FragColor.rgb += aquaGlow*exp(-below*vec3(.0045,.008,.012));`);
      extra?.apply(shader);
    };
    return material;
  }

  // One wind for everything (`shared.uWind`: direction x, z and strength). It comes in gusts: fronts that travel downwind
  // over the sea. The water darkens and ruffles under a gust, and what floats or flies answers as the front reaches it.
  const GUST_GLSL = `float gustAt(vec2 p, vec3 wind, float t) {
      vec2 W = vec2(.8,.6), Wp = vec2(-W.y, W.x);   // gust fronts keep one heading; see ripples()
      float a = dot(p,W)/360. - t*.22, c = dot(p,Wp)/150.;
      float n = sin(a*6.2831 + sin(c*4.1)*1.3)*.5 + sin(a*14.7 + c*9.2 + 1.7)*.3 + sin(c*6. + a*3.3)*.2;
      return smoothstep(-.1,.75,n)*wind.z;
    }`;
  const gustAt = (x, z, t) => {
    const w = shared.uWind.value, a = (x * .8 + z * .6) / 360 - t * .22, c = (-x * .6 + z * .8) / 150;
    const n = Math.sin(a * 6.2831 + Math.sin(c * 4.1) * 1.3) * .5 + Math.sin(a * 14.7 + c * 9.2 + 1.7) * .3 + Math.sin(c * 6 + a * 3.3) * .2;
    const k = Math.min(1, Math.max(0, (n + .1) / .85));
    return k * k * (3 - 2 * k) * w.z;
  };
  // Things floating on the surface drift aside as the hull pushes through them, and bob with the swell.
  function floating(material) {
    material.customProgramCacheKey = () => 'floating';
    material.onBeforeCompile = shader => {
      shader.uniforms.uTime = shared.uTime;
      shader.uniforms.uBoat = shared.uBoat;
      shader.uniforms.uWind = shared.uWind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uBoat, uWind;\n' + GUST_GLSL)
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
            vec2 home = instanceMatrix[3].xz;
            vec2 away = home - uBoat.xy;
            float c = cos(uBoat.z), s = sin(uBoat.z);
            vec2 local = vec2(away.x*c + away.y*s, -away.x*s + away.y*c) / vec2(50.,27.);
            float inside = length(local);
            if(inside < 1.) mvPosition.xz += normalize(away + vec2(.001)) * (1.-inside) * 34.;
            mvPosition.xz += vec2(sin(uTime*.6 + home.y*.03),cos(uTime*.5 + home.x*.03)) * 1.4;
            // A gust reaches it: it is pushed a little downwind, its windward rim lifts and it flutters, then it settles back.
            float gust = gustAt(home, uWind, uTime);
            vec2 rim = mvPosition.xz - home;
            mvPosition.y += max(0., dot(rim,-uWind.xy)*.03 + sin(uTime*1.7 + home.x*.7 + home.y*.4)*length(rim)*.008)*gust;   // (a rim lifts; none goes under)
            mvPosition.xz += uWind.xy*gust*1.6;
          #endif
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`);
    };
    return material;
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
  }

  function textureFrom(image) {
    const texture = new T.Texture(image);
    texture.colorSpace = T.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }

  // Worn boulders: a sphere cut by a few random planes whose edges have been rubbed round, so each has broad faces and soft shoulders.
  // `detail` is how finely the sphere is cut up: 4 for stone, less for flat-shaded ice, whose facets should be few and big.
  function boulderGeometry(seed, detail = 4) {
    const geometry = new T.IcosahedronGeometry(1, detail);
    const at = geometry.attributes.position;
    const v = new T.Vector3();
    const cuts = Array.from({ length: 8 }, (_, i) => {
      const turn = (i + randomAt(seed, i) * .8) / 8 * TAU * 1.6, rise = randomAt(i, seed * 3) * 1.25 - .25;
      return { n: new T.Vector3(Math.cos(turn), rise, Math.sin(turn)).normalize(), d: .60 + randomAt(seed * 7, i + 2) * .34 };
    });
    const keys = [];
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).normalize();
      keys.push(`${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`);
      let sum = Math.exp(-11 * 1.08);
      for (const cut of cuts) { const facing = v.dot(cut.n); if (facing > .1) sum += Math.exp(-11 * cut.d / facing); }
      const lump = 1 + Math.sin(v.x * 4.1 + seed) * Math.cos(v.z * 3.7 - seed * 2) * .045 + Math.sin(v.y * 5.3 + v.x * 2.9 + seed * 5) * .03;
      v.multiplyScalar(-Math.log(sum) / 11 * lump * 1.12);
      at.setXYZ(i, v.x, Math.max(v.y, -.25) * .72, v.z);
    }
    return smoothed(geometry, keys);
  }

  // The icosahedron keeps its triangles separate; share normals between touching corners or every face shows.
  function smoothed(geometry, keys) {
    const at = geometry.attributes.position;
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    const shared = new Map();
    for (let i = 0; i < at.count; i += 3) {
      a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, i + 1); c.fromBufferAttribute(at, i + 2);
      const face = b.sub(a).cross(c.sub(a));
      for (let k = 0; k < 3; k++) {
        const key = keys[i + k];
        if (!shared.has(key)) shared.set(key, new T.Vector3());
        shared.get(key).add(face);
      }
    }
    for (const normal of shared.values()) normal.normalize();
    keys.forEach((key, i) => { const n = shared.get(key); geometry.attributes.normal.setXYZ(i, n.x, n.y, n.z); });
    return geometry;
  }

  // Growth: a dome of rounded clumps, used for moss cushions on land and for coral heads below.
  function tuftGeometry(seed) {
    const geometry = new T.IcosahedronGeometry(1, 6);
    const at = geometry.attributes.position;
    const v = new T.Vector3();
    const clumps = Array.from({ length: 34 }, (_, i) => {
      const y = 1 - (i + .5) / 34 * 1.5, turn = i * 2.39996 + randomAt(i, seed) * .9, r = Math.sqrt(Math.max(0, 1 - y * y));
      return new T.Vector3(Math.cos(turn) * r, y, Math.sin(turn) * r);
    });
    const keys = [];
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).normalize();
      keys.push(`${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`);
      let near = 9;
      for (const clump of clumps) near = Math.min(near, v.distanceTo(clump));
      v.multiplyScalar(.84 + .20 * Math.sqrt(Math.max(0, 1 - (near / .46) ** 2)));
      at.setXYZ(i, v.x, Math.max(v.y, -.3), v.z);
    }
    return smoothed(geometry, keys);
  }

  function hullParts() {
    const stations = 20, ring = 10;
    const outline = [];
    const shape = t => {
      const width = 15.5 * Math.pow(1 - Math.pow(Math.max(0, t), 2.3), .72) * (t < 0 ? 1 - .20 * t * t : 1);
      const sheer = 8.5 + (t > 0 ? 4.2 * t * t : 1.4 * t * t);
      const keel = -5 + (t > .55 ? (t - .55) * 17 : 0);
      return { width, sheer, keel };
    };
    const positions = [], index = [];
    for (let i = 0; i <= stations; i++) {
      const t = -1 + 2 * i / stations;
      const { width, sheer, keel } = shape(t);
      for (let j = 0; j <= ring; j++) {
        const angle = (-1 + 2 * j / ring) * Math.PI / 2;
        const z = Math.sign(angle) * width * Math.pow(Math.abs(Math.sin(angle)), .68);
        const y = sheer - (sheer - keel) * Math.pow(Math.cos(angle), 1.15);
        positions.push(t * 38, y, z);
      }
      outline.push({ x: t * 38, width, sheer });
    }
    for (let i = 0; i < stations; i++) for (let j = 0; j < ring; j++) {
      const a = i * (ring + 1) + j, b = a + ring + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const centre = positions.length / 3;
    positions.push(-38, 2, 0);
    for (let j = 0; j < ring; j++) index.push(centre, j + 1, j);
    const hull = new T.BufferGeometry();
    hull.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    hull.setIndex(index);
    hull.computeVertexNormals();
    const deckPositions = [], deckIndex = [];
    outline.forEach(({ x, width }, i) => {
      deckPositions.push(x, .6, -width * .74, x, .6, width * .74);
      if (i) { const a = i * 2; deckIndex.push(a - 2, a - 1, a, a, a - 1, a + 1); }
    });
    const deck = new T.BufferGeometry();
    deck.setAttribute('position', new T.Float32BufferAttribute(deckPositions, 3));
    deck.setIndex(deckIndex);
    deck.computeVertexNormals();
    const rimPoints = [];
    outline.forEach(({ x, width, sheer }) => rimPoints.push(new T.Vector3(x, sheer, width)));
    [...outline].reverse().forEach(({ x, width, sheer }) => rimPoints.push(new T.Vector3(x, sheer, -width)));
    const rim = new T.TubeGeometry(new T.CatmullRomCurve3(rimPoints, true, 'catmullrom', .1), 120, 1.25, 6, true);
    const foamPoints = [];
    outline.forEach(({ x, width }) => foamPoints.push(new T.Vector3(x * 1.01, .35, width * .93 + .8)));
    [...outline].reverse().forEach(({ x, width }) => foamPoints.push(new T.Vector3(x * 1.01, .35, -width * .93 - .8)));
    const foam = new T.TubeGeometry(new T.CatmullRomCurve3(foamPoints, true, 'catmullrom', .1), 120, .55, 4, true);
    // A lid across the gunwale, never seen: it only writes depth, just before the sea is drawn, so the sea's surface cannot
    // show inside the boat when the hull dips or heels.
    const lidPositions = [], lidIndex = [];
    outline.forEach(({ x, width, sheer }, i) => {
      lidPositions.push(x, sheer - .5, -width * .98, x, sheer - .5, width * .98);
      if (i) { const a = i * 2; lidIndex.push(a - 2, a - 1, a, a, a - 1, a + 1); }
    });
    const lid = new T.BufferGeometry();
    lid.setAttribute('position', new T.Float32BufferAttribute(lidPositions, 3));
    lid.setIndex(lidIndex);
    return { hull, deck, rim, foam, lid };
  }

  // Planks for a hull and a deck: seams, grain, chipped paint down to pale wood, nail heads. White, so the hull's own colour tints it.
  let plankArt = null;
  function planks() {
    if (plankArt) return plankArt;
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    let n = 7; const r = () => (n = (n * 48271) % 2147483647) / 2147483647;
    g.fillStyle = '#eee6da'; g.fillRect(0, 0, 512, 128);
    for (let row = 0; row < 5; row++) {
      const y = row * 25.6;
      g.fillStyle = 'rgba(120,80,45,' + (.04 + r() * .14).toFixed(3) + ')'; g.fillRect(0, y, 512, 25.6);
      for (let i = 0; i < 44; i++) { const x = r() * 512, yy = y + 3 + r() * 20; g.strokeStyle = r() < .5 ? 'rgba(90,55,30,.22)' : 'rgba(255,250,235,.4)'; g.lineWidth = .8 + r() * 1.4; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + 22, yy + (r() - .5) * 4, x + 30 + r() * 40, yy + (r() - .5) * 3); g.stroke(); }
      g.fillStyle = 'rgba(48,26,14,.62)'; g.fillRect(0, y, 512, 2.2);
      g.fillStyle = 'rgba(255,240,215,.5)'; g.fillRect(0, y + 2.2, 512, 1.2);
      const joint = r() * 440 + 30; g.fillStyle = 'rgba(48,26,14,.55)'; g.fillRect(joint, y, 2, 25.6);
      for (const x of [joint - 7, joint + 9]) for (const dy of [8, 18]) { g.fillStyle = 'rgba(40,28,20,.7)'; g.beginPath(); g.arc(x, y + dy, 2, 0, Math.PI * 2); g.fill(); }
    }
    for (let i = 0; i < 46; i++) { const x = r() * 512, y = r() * 128; g.fillStyle = r() < .7 ? 'rgba(255,244,218,.75)' : 'rgba(60,34,18,.4)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x + (r() - .5) * 16, y + (r() - .5) * 6); g.fill(); }
    plankArt = new T.CanvasTexture(c); plankArt.colorSpace = T.SRGBColorSpace; plankArt.wrapS = plankArt.wrapT = T.RepeatWrapping; plankArt.anisotropy = 4;
    return plankArt;
  }
  // Give a hull shape without texture coordinates a set laid along its length.
  function alongPlanks(geo, across) {
    if (!geo || geo.getAttribute('uv')) return;
    const p = geo.getAttribute('position'), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / 62; uv[i * 2 + 1] = across === 'z' ? p.getZ(i) / 24 : (p.getY(i) + Math.abs(p.getZ(i)) * .25) / 15; }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  }
  function buildBoat(parts, palette) {
    const group = new T.Group();
    const wood = aquatic(new T.MeshLambertMaterial({ color: palette.hull, side: T.DoubleSide }));
    const plank = new T.MeshLambertMaterial({ color: palette.deck, side: T.DoubleSide });
    const trim = new T.MeshLambertMaterial({ color: palette.trim });
    alongPlanks(parts.hull, 'y'); alongPlanks(parts.deck, 'z');
    wood.map = planks(); plank.map = planks();
    const shell = [];
    const add = (mesh, shadow = true) => { mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); shell.push(mesh); return mesh; };
    add(new T.Mesh(parts.hull, wood));
    add(new T.Mesh(parts.deck, plank), false);
    add(new T.Mesh(parts.rim, trim));
    const foam = add(new T.Mesh(parts.foam, new T.MeshBasicMaterial({ color: '#f4fffb', transparent: true, opacity: .85 })), false);
    foam.receiveShadow = false;
    if (parts.lid) {
      const lid = add(new T.Mesh(parts.lid, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: T.DoubleSide })), false);
      lid.receiveShadow = false; lid.renderOrder = 4; lid.userData.lid = true;
    }
    {
      // The water darkens where the hull meets it, so the boat sits in the sea and not on top of it.
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const soft = g.createRadialGradient(32, 32, 6, 32, 32, 32);
      soft.addColorStop(0, 'rgba(4,22,34,.62)'); soft.addColorStop(.55, 'rgba(4,22,34,.4)'); soft.addColorStop(1, 'rgba(4,22,34,0)');
      g.fillStyle = soft; g.fillRect(0, 0, 64, 64);
      const contact = new T.Mesh(new T.PlaneGeometry(104, 56).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
      contact.position.y = .8; contact.renderOrder = 3; group.add(contact);
    }
    for (const x of [-20, 6]) {
      const bench = add(new T.Mesh(new T.BoxGeometry(6, 1.4, 26), plank));
      bench.position.set(x, 5.4, 0);
    }
    {
      // Brass, rope and iron: cleats, a coil on the foredeck and studs round the rail.
      const brass = new T.MeshLambertMaterial({ color: '#e0b04a', emissive: '#5a3c0c', emissiveIntensity: .5 }), hemp = new T.MeshLambertMaterial({ color: '#cbb078' });
      const coil = new T.Group(); coil.position.set(17, 5.6, -4);
      for (let k = 0; k < 4; k++) { const turn = new T.Mesh(new T.TorusGeometry(4.6 - k * .8, .55, 5, 20), hemp); turn.rotation.x = Math.PI / 2; turn.position.y = k * .28; coil.add(turn); }
      const tail = new T.Mesh(new T.CylinderGeometry(.5, .5, 9, 5), hemp); tail.rotation.z = Math.PI / 2; tail.position.set(6, 0, 3.6); tail.rotation.y = -.5; coil.add(tail);
      group.add(coil); shell.push(coil);
      parts.rim.computeBoundingBox();
      const box = parts.rim.boundingBox, pos = parts.rim.getAttribute('position'), studs = [];
      for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 90))) studs.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
      const stud = new T.InstancedMesh(new T.SphereGeometry(.55, 6, 5), brass, studs.length), at = new T.Object3D();
      studs.forEach(([x, y, z], i) => { at.position.set(x, box.max.y + .15, z); at.updateMatrix(); stud.setMatrixAt(i, at.matrix); });
      group.add(stud); shell.push(stud);
      for (const [x, side] of [[14, -1], [14, 1], [-12, -1], [-12, 1]]) {
        let z = 0; for (const s of studs) if (Math.abs(s[0] - x) < 5 && s[2] * side > z * side) z = s[2];
        if (!z) continue;
        const horn = new T.Mesh(new T.CapsuleGeometry(.6, 3.4, 3, 6), brass); horn.rotation.z = Math.PI / 2; horn.position.set(x, box.max.y + 1.3, z - side * .8);
        const foot = new T.Mesh(new T.CylinderGeometry(.8, 1, 1.2, 6), brass); foot.position.set(x, box.max.y + .5, z - side * .8);
        group.add(horn, foot); shell.push(horn, foot);
      }
    }
    const crew = {};
    if (palette.crew) {
      // The Lamplighter: stands at the stern under a wide pale hat, sculls with one long oar, trails a red scarf,
      // carries a lantern over the bow, and keeps a fishing bird.
      const coat = new T.MeshLambertMaterial({ color: '#2a3470' });
      const skin = new T.MeshLambertMaterial({ color: '#d9a47e' });
      const reed = new T.MeshLambertMaterial({ color: '#efe4c6' });
      const red = new T.MeshLambertMaterial({ color: '#e2452c', side: T.DoubleSide });
      const figure = new T.Group();
      figure.position.set(-23, 6, 0);
      // A wide-sleeved robe with a printed pattern, a carved mask under a deep woven hat hung with glass floats.
      const paintOn = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
      const robeArt = (base, accent, style) => paintOn(256, 256, (g, w, h) => {
        g.fillStyle = base; g.fillRect(0, 0, w, h);
        // Ripple roundels: rings inside rings, cut by the hem, like rain on still water.
        let n = 7;
        for (let k = 0; k < 9; k++) {
          n = (n * 37 + 11) % 101;
          const x = (k % 3) * 86 + 40 + (n % 20), y = Math.floor(k / 3) * 86 + 30 + (n % 30), r = 26 + (n % 16);
          for (let q = 0; q < 3 + (style > 3 ? 1 : 0); q++) { g.strokeStyle = q % 2 ? base : accent; g.lineWidth = q ? 5 : 9; g.beginPath(); g.arc(x, y, r - q * 8, 0, TAU); g.stroke(); }
          g.fillStyle = accent; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
        }
        g.fillStyle = accent; g.fillRect(0, h - 22, w, 22);
        g.fillStyle = base; for (let x = 0; x < w; x += 22) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 11, h - 16); g.lineTo(x + 22, h); g.fill(); }
        g.globalAlpha = .12; g.strokeStyle = '#000'; g.lineWidth = 2; for (let k = 0; k < 60; k++) { n = (n * 53 + 7) % 257; g.beginPath(); g.moveTo(n, (k * 37) % h); g.lineTo(n + 18, (k * 37) % h + 5); g.stroke(); }
      });
      const maskArt = (base, accent, style) => paintOn(128, 160, (g, w, h) => {
        g.fillStyle = base; g.fillRect(0, 0, w, h);
        const shade = g.createRadialGradient(64, 70, 20, 64, 80, 96); shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = shade; g.fillRect(0, 0, w, h);
        g.lineCap = 'round';
        for (const side of [-1, 1]) {
          const x = 64 + side * 26;
          // A slanted eye cut through the wood, with a bright ring behind it.
          g.fillStyle = '#17110f'; g.beginPath(); g.ellipse(x, 66, 18, 10, side * -.32, 0, TAU); g.fill();
          g.fillStyle = style > 2 ? '#ffd24a' : '#f4efe2'; g.beginPath(); g.arc(x + side * 1, 66, 4.6, 0, TAU); g.fill();
          g.fillStyle = '#17110f'; g.beginPath(); g.arc(x + side * 1, 66, 2, 0, TAU); g.fill();
          g.strokeStyle = accent; g.lineWidth = 12; g.beginPath(); g.moveTo(x - side * 16, 52); g.quadraticCurveTo(x, 38, x + side * 22, 40); g.stroke();
          g.lineWidth = 5; for (let k = 0; k < (style > 1 ? 3 : 1); k++) { g.beginPath(); g.moveTo(x + side * 10, 86 + k * 11); g.lineTo(x + side * 26, 92 + k * 11); g.stroke(); }
          if (style > 3) { g.lineWidth = 3; g.beginPath(); g.moveTo(64 + side * 12, 112); g.quadraticCurveTo(64 + side * 40, 104, 64 + side * 54, 124); g.stroke(); }
          if (style > 2) { g.fillStyle = '#fbf6e8'; g.beginPath(); g.moveTo(64 + side * 12, 119); g.lineTo(64 + side * 17, 132); g.lineTo(64 + side * 22, 119); g.fill(); }
        }
        g.fillStyle = accent; g.beginPath(); g.arc(64, 26, style > 4 ? 10 : 7, 0, TAU); g.fill();
        if (style > 1) for (const dx of [-16, 16]) { g.beginPath(); g.arc(64 + dx, 20, 3.5, 0, TAU); g.fill(); }
        g.strokeStyle = '#17110f'; g.lineWidth = 4; g.beginPath(); g.moveTo(38, 120); g.quadraticCurveTo(64, 112, 90, 120); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 72); g.lineTo(60, 100); g.lineTo(68, 100); g.stroke();
      });
      const weave = paintOn(128, 128, (g, w, h) => {
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(70,45,10,.5)'; g.lineWidth = 2;
        for (let y = 6; y < h; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        for (let x = 0; x < w; x += 8) for (let y = (x / 8 % 2) * 6; y < h; y += 12) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5, y + 6); g.stroke(); }
      });
      weave.wrapS = weave.wrapT = T.RepeatWrapping; weave.repeat.set(6, 2);
      coat.color.set('#ffffff'); coat.map = robeArt('#2a3470', '#e9dcae', 1);
      reed.map = weave; reed.side = T.DoubleSide;
      const robe = new T.Mesh(new T.CylinderGeometry(2.3, 5.6, 15, 14), coat);
      robe.position.y = 7.5;
      const sash = new T.Mesh(new T.CylinderGeometry(3.4, 3.8, 1.6, 12), red);
      sash.position.y = 8.4;
      const top = new T.Group();
      top.position.y = 17.4;
      const head = new T.Mesh(new T.SphereGeometry(2.9, 12, 10), new T.MeshLambertMaterial({ color: '#1d1a1c' }));
      const maskSkin = new T.MeshLambertMaterial({ map: maskArt('#f2ead8', '#d8342a', 2), emissive: '#ffffff', emissiveIntensity: .6 }); maskSkin.emissiveMap = maskSkin.map;
      const mask = new T.Mesh(new T.SphereGeometry(3.12, 12, 10, Math.PI - .85, 1.7, .42, 1.8), maskSkin);
      mask.scale.set(1.22, 1.3, 1.25); mask.position.y = -.5;
      // A deep woven bowl of a hat; glass floats and paper tags hang from the brim and swing as he moves.
      const hat = new T.Mesh(new T.SphereGeometry(12.6, 26, 8, 0, TAU, 0, .98), reed);
      hat.scale.y = .52; hat.position.y = -1.4;
      const hatRing = new T.Mesh(new T.TorusGeometry(10.5, .55, 6, 30), new T.MeshLambertMaterial({ color: '#8a6a2e' }));
      hatRing.rotation.x = Math.PI / 2; hatRing.position.y = 2.2;
      const finial = new T.Mesh(new T.BoxGeometry(3.4, .5, 3.4), red);
      finial.position.y = 5.3; finial.rotation.y = Math.PI / 4;
      const glass = new T.MeshLambertMaterial({ color: '#dff3ee', emissive: '#7fb8a8', emissiveIntensity: .6 }), cord = new T.MeshLambertMaterial({ color: '#3a2c20' });
      crew.charms = [];
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * TAU + .2, hang = new T.Group();
        hang.position.set(Math.cos(a) * 11.3, 2.2, Math.sin(a) * 11.3);
        const line = new T.Mesh(new T.CylinderGeometry(.1, .1, 3.2, 4), cord); line.position.y = -1.6;
        const float = new T.Mesh(new T.IcosahedronGeometry(1.25, 0), glass); float.position.y = -3.6;
        const tag = new T.Mesh(new T.PlaneGeometry(.8, 2.4), red); tag.position.y = -5.6; tag.rotation.y = a;
        hang.add(line, float, tag); top.add(hang); crew.charms.push(hang);
      }
      for (const side of [-1, 1]) {
        const arm = new T.Mesh(new T.CapsuleGeometry(1.25, 8, 3, 8), coat);
        arm.rotation.set(side * .35, 0, 1.15);
        arm.position.set(-4.2, 12.6, side * 2.4);
        arm.castShadow = true;
        const sleeve = new T.Mesh(new T.CylinderGeometry(1.5, 3.6, 7.5, 8, 1, true), coat);
        sleeve.position.y = -1.2; sleeve.castShadow = true; arm.add(sleeve);
        figure.add(arm);
      }
      for (const part of [head, mask, hat, hatRing, finial]) { part.castShadow = true; top.add(part); }
      for (const part of [robe, sash]) { part.castShadow = true; figure.add(part); }
      figure.add(top);
      crew.top = top; crew.mask = mask;
      // Clothes follow what is worn: each forged piece brings its own colours and cut.
      crew.dress = (state) => {
        const worn = state.worn || {}, wear = state.look || {}, forge = globalThis.HushWorld?.forge || [];
        const key = [worn.hat, worn.mask, worn.robe, wear.hat, wear.coat, wear.scarf].join('|');
        if (key === crew.key) return;
        crew.key = key;
        const of = (slot) => (forge.find(item => item.id === worn[slot]) || {}).look || {};
        const r = of('robe'), m = of('mask'), h = of('hat');
        coat.map?.dispose(); coat.map = robeArt(r.color || wear.coat || '#2a3470', r.accent || '#e9dcae', r.style || 1); coat.needsUpdate = true;
        maskSkin.map?.dispose(); maskSkin.map = maskArt(m.color || '#f2ead8', m.accent || wear.scarf || '#d8342a', m.style || 2); maskSkin.emissiveMap = maskSkin.map; maskSkin.needsUpdate = true;
        reed.color.set(h.color || wear.hat || '#efe4c6'); hatRing.material.color.set(h.accent || '#8a6a2e');
        hat.scale.set(1 + (h.style || 1) * .025, .52 + (h.style || 1) * .02, 1 + (h.style || 1) * .025);
        red.color.set(wear.scarf || '#e2452c');
      };
      {
        const leather = new T.MeshLambertMaterial({ color: '#7a4a2a' }), ink = new T.MeshLambertMaterial({ color: '#1d1a1c' });
        const brass = new T.MeshLambertMaterial({ color: '#f0c040', emissive: '#6a4a08' }), warm = new T.MeshBasicMaterial({ color: '#ffd778' });
        const add = (geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; figure.add(m); return m; };
        // Dark hair tied behind, and the wide sleeves of the robe.
        add(new T.CapsuleGeometry(.7, 4.4, 3, 6), ink, -3.2, 14.6, 0, 0, 0, .35);
        add(new T.SphereGeometry(.55, 6, 5), red, -3.9, 12.6, 0);
        // A high collar, cuffs and a pale hem on the coat.
        add(new T.CylinderGeometry(2.7, 3.1, 1.8, 12, 1, true), reed, 0, 15.2, 0);
        add(new T.TorusGeometry(4.75, .38, 6, 20), reed, 0, .5, 0, Math.PI / 2);
        add(new T.CylinderGeometry(.5, .5, 13, 5), reed, 2.5, 7.4, 0, 0, 0, .16);
        for (let k = 0; k < 3; k++) add(new T.SphereGeometry(.36, 5, 4), brass, 2.7 + k * .34, 11.5 - k * 2.2, 0);
        // A pack with a bedroll, a net float and a small brass lamp at the belt that is always lit.
        add(new T.BoxGeometry(3.4, 5.6, 5), leather, -3.9, 10.2, 0);
        add(new T.CylinderGeometry(1.3, 1.3, 6.2, 8), new T.MeshLambertMaterial({ color: '#9fb8a8' }), -4, 13.8, 0, Math.PI / 2);
        for (const z of [-2, 2]) add(new T.BoxGeometry(.4, 5.8, .5), ink, -2.2, 10.2, z);
        add(new T.SphereGeometry(1.1, 8, 6), new T.MeshLambertMaterial({ color: '#e07a3c' }), -5.4, 8.6, 2.6);
        add(new T.BoxGeometry(1.5, 1.9, 1.5), warm, 2.4, 6.6, 3.3);
        add(new T.ConeGeometry(1.2, .9, 4), brass, 2.4, 8, 3.3, 0, Math.PI / 4);
        add(new T.BoxGeometry(2, 2.2, 1.2), leather, .4, 7, -3.9);

      }
      group.add(figure);
      crew.figure = figure;
      crew.hat = hat;
      crew.coat = coat;
      crew.arms = figure.children.filter(part => part.geometry?.type === 'CapsuleGeometry');
      const scarf = new T.Mesh(new T.PlaneGeometry(1, 1, 1, 9), red);
      scarf.frustumCulled = false;
      scarf.castShadow = true;
      group.add(scarf);
      crew.scarf = scarf;
      // One long sculling oar over the stern.
      const scull = new T.Group();
      scull.position.set(-36, 10.5, 0);
      const shaft = new T.Mesh(new T.CylinderGeometry(.7, .7, 44, 6), new T.MeshLambertMaterial({ color: '#b98a52' }));
      shaft.rotation.z = Math.PI / 2 - .40;
      shaft.position.set(-6, -2.6, 0);
      const blade = new T.Mesh(new T.BoxGeometry(13, 3.4, .8), aquatic(new T.MeshLambertMaterial({ color: '#e07a3c' })));
      blade.rotation.z = -.40;
      blade.position.set(-28, -11.6, 0);
      shaft.castShadow = blade.castShadow = true;
      scull.add(shaft, blade);
      group.add(scull);
      crew.scull = scull;
      // The Lamplighter proper (hero3d.js): a jointed figure with his own oar, rod and harpoon. The old figure stays as the fallback.
      // He is drawn half as big again as life: at the game's distance the one character has to carry the frame.
      const HERO = 1.5, hero = globalThis.HushHero?.build(T, { oarLock: [-13 / HERO, 4.5 / HERO, 0] });
      if (hero) {
        hero.group.position.copy(figure.position);
        hero.group.scale.setScalar(HERO);
        hero.group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.frustumCulled = false; } });
        group.add(hero.group);
        figure.visible = scarf.visible = scull.visible = false;
        crew.hero = hero;
      }
      // Lantern on a bowed pole over the stem.
      const dark = new T.MeshLambertMaterial({ color: '#3a2c22' });
      const pole = new T.Mesh(new T.TorusGeometry(13, .55, 6, 14, 1.25), dark);
      pole.position.set(22, 9, 0);
      pole.rotation.z = .35;
      const lamp = new T.Mesh(new T.BoxGeometry(3.4, 4.4, 3.4), new T.MeshLambertMaterial({ color: '#ffd768', emissive: '#e09a18', emissiveIntensity: 1.2 }));
      const roof = new T.Mesh(new T.ConeGeometry(3.2, 2, 4), dark);
      const lantern = new T.Group();
      roof.position.y = 3.2;
      roof.rotation.y = Math.PI / 4;
      lantern.add(lamp, roof);
      lantern.position.set(37.5, 17.5, 0);
      pole.castShadow = lamp.castShadow = true;
      group.add(pole, lantern);
      crew.lantern = lantern;
      crew.pole = pole;
      crew.lamp = lamp;
      // The fishing bird on the gunwale.
      const feather = new T.MeshLambertMaterial({ color: '#1d2b33' });
      const bird = new T.Group();
      const breast = new T.Mesh(new T.SphereGeometry(2.6, 10, 8), feather);
      breast.scale.set(1.35, 1.05, .9);
      const neck = new T.Mesh(new T.CapsuleGeometry(.75, 3.6, 3, 6), feather);
      neck.position.set(1.8, 3.3, 0);
      neck.rotation.z = -.35;
      const birdHead = new T.Group();
      birdHead.position.set(2.7, 5.9, 0);
      const skull = new T.Mesh(new T.SphereGeometry(1.2, 8, 6), feather);
      const beak = new T.Mesh(new T.ConeGeometry(.5, 3.2, 6), new T.MeshLambertMaterial({ color: '#f2a53a' }));
      beak.rotation.z = -Math.PI / 2;
      beak.position.x = 2.2;
      const cheek = new T.Mesh(new T.SphereGeometry(.62, 6, 5), reed);
      cheek.position.set(.6, -.2, .85);
      birdHead.add(skull, beak, cheek);
      const tailFan = new T.Mesh(new T.ConeGeometry(1.5, 4, 5), feather);
      tailFan.rotation.z = Math.PI / 2 + .3;
      tailFan.position.set(-3.6, -.4, 0);
      bird.add(breast, neck, birdHead, tailFan);
      bird.position.set(14, 11.6, 11.5);
      bird.rotation.y = -.5;
      bird.traverse(part => { part.castShadow = true; });
      group.add(bird);
      crew.birdHead = birdHead;
      crew.bird = bird;
      const barrel = add(new T.Mesh(new T.CylinderGeometry(4, 4, 6.5, 12), new T.MeshLambertMaterial({ color: '#8a5a33' })));
      barrel.position.set(17, 4.6, -3.5);
      const coil = add(new T.Mesh(new T.TorusGeometry(3, 1, 6, 14), new T.MeshLambertMaterial({ color: '#efe6cf' })), false);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(4, 2.2, 5.5);
    }
    group.userData.shell = shell;
    group.userData.paint = { wood, plank, trim };
    return { group, crew };
  }

  function waterMaterial() {
    return new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: shared.uTime,
        uStorm: shared.uStorm,
        uSun: { value: SUN }, uSunTint: shared.uSunTint,
        uWind: shared.uWind,
        uRings: { value: Array.from({ length: 24 }, () => new T.Vector4()) },
        uClimes: shared.uClimes,
        uZoneBox: shared.uZoneBox,
      },
      vertexShader: `varying vec3 vWp;
        void main() { vec4 w = modelMatrix * vec4(position,1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTime, uStorm; uniform vec3 uSun, uWind; uniform vec4 uSunTint; uniform vec4 uRings[24];
        uniform sampler2D uClimes; uniform vec4 uZoneBox;
        varying vec3 vWp;
        ${noiseGLSL}
        ${GUST_GLSL}
        float swell(vec2 p) {
          return vnoise(p*.030-vec2(uTime*.20,uTime*.15))*.62 + vnoise(p*.083-vec2(uTime*.50,uTime*.38))*.30
            + sin(dot(p,vec2(.019,.014))-uTime*.55)*.22
            + uStorm*(sin(dot(p,vec2(.021,.013))-uTime*1.7)*.75 + vnoise(p*.05-vec2(uTime*.9,uTime*.6))*.9);
        }
        // The small wind waves, as slopes. Sunlight comes back to the eye only from the places where the water is tilted just so,
        // and those places are lines that ride along with the waves: glints slide, stretch into crescents, meet and part.
        // Nothing here blinks. spread is how wide the slopes range (the variance), which is how wide the sun's road is.
        vec2 ripples(vec2 p, float rough, out float spread) {
          vec2 W = vec2(.8,.6), Wp = vec2(-W.y,W.x);
          vec2 q = p + 3.2*vec2(vnoise(p*.021+vec2(uTime*.03,0.)),vnoise(p*.021+7.-vec2(0.,uTime*.03)));
          vec2 s = vec2(0.); spread = 0.;
          { vec2 D = W*0.6428 + Wp*-0.7660; float S = 0.0500*rough; s += D*S*cos(dot(D,q)*0.8976 - uTime*6.1655 + 1.3000); spread += .5*S*S; }
          { vec2 D = W*0.8192 + Wp*0.5736; float S = 0.0550*rough; s += D*S*cos(dot(D,q)*0.6981 - uTime*5.4375 + 4.1000); spread += .5*S*S; }
          { vec2 D = W*0.9397 + Wp*-0.3420; float S = 0.0600*rough; s += D*S*cos(dot(D,q)*0.5236 - uTime*4.7090 + 0.7000); spread += .5*S*S; }
          { vec2 D = W*0.5736 + Wp*0.8192; float S = 0.0550*rough; s += D*S*cos(dot(D,q)*0.4189 - uTime*4.2118 + 2.9000); spread += .5*S*S; }
          { vec2 D = W*0.9848 + Wp*0.1736; float S = 0.0650*rough; s += D*S*cos(dot(D,q)*0.3307 - uTime*3.7423 + 5.3000); spread += .5*S*S; }
          { vec2 D = W*0.7880 + Wp*-0.6157; float S = 0.0600*rough; s += D*S*cos(dot(D,q)*0.2417 - uTime*3.1991 + 3.6000); spread += .5*S*S; }
          { vec2 D = W*0.9063 + Wp*0.4226; float S = 0.0600*rough; s += D*S*cos(dot(D,q)*0.1848 - uTime*2.7975 + 0.2000); spread += .5*S*S; }
          { vec2 D = W*0.9903 + Wp*-0.1392; float S = 0.0500*rough; s += D*S*cos(dot(D,q)*0.1337 - uTime*2.3794 + 4.8000); spread += .5*S*S; }
          return s;
        }
        // (The old blinking spark, kept only because ash and flecks still use the touch below.)
        float sparkle(vec2 p, float size, float density, float salt) {
          vec2 q = p/size, cell = floor(q);
          float a = hash21(cell+salt), b = hash21(cell+salt+31.7), c = hash21(cell-salt+67.3);
          float on = smoothstep(.5,.95,sin(uTime*(2.4+b*5.)+c*6.2831));
          vec2 d = (fract(q)-.5-(vec2(b,c)-.5)*.5)*vec2(.75,1.25);
          float core = smoothstep(.17,.03,length(d));
          float flare = smoothstep(.36,0.,abs(d.x)*7.+abs(d.y)) + smoothstep(.30,0.,abs(d.y)*7.+abs(d.x));
          return step(a,density)*on*clamp(core+flare*.55,0.,1.);
        }
        // One touch of a loaded brush per cell: a small soft-ended oval that swells, holds and is gone.
        float touches(vec2 p, vec2 size, float density, float salt) {
          vec2 q = p/size;
          q.x += hash21(vec2(floor(q.y),salt))*9.;
          vec2 cell = floor(q);
          float a = hash21(cell+salt), b = hash21(cell+salt+31.7), c = hash21(cell-salt+67.3);
          float life = smoothstep(.05,.75,sin(uTime*(.8+b*1.3)+c*6.2831));
          float r = (.15+.19*b)*life;
          float d = length((fract(q)-.5-(vec2(b,c)-.5)*.30)*vec2(1.,1.2));
          return step(a,density)*smoothstep(r+.03,r-.05,d)*step(.02,life);
        }
        void main() {
          vec2 p = vWp.xz;
          float h = swell(p);
          vec2 g = vec2(swell(p+vec2(1.6,0.))-h,swell(p+vec2(0.,1.6))-h)/1.6;
          vec3 N = normalize(vec3(-g.x*15.,1.,-g.y*15.));
          vec3 V = normalize(cameraPosition-vWp);
          vec3 H = normalize(V+uSun);
          float fresnel = pow(1.-max(dot(N,V),0.),2.6);
          float ring = 0., waver = (vnoise(p*.07+uTime*.2)-.5)*5., broken = smoothstep(.22,.58,vnoise(p*.09-uTime*.15));
          for(int i = 0; i < 24; i++) {
            vec4 r = uRings[i];
            if(r.w > 0.) ring += (1.-smoothstep(0.,1.0+r.z*.018,abs(length(p-r.xy)+waver*min(1.,r.z*.04)-r.z))) * r.w;
          }
          ring = clamp(ring*broken,0.,1.);
          float road = pow(max(dot(vec3(0.,1.,0.),H),0.),13.);
          float crest = smoothstep(.25,.85,h);
          // Cat's paws: where a gust is passing the surface ruffles and goes a shade darker; ruffled water is steeper water,
          // so the glints crowd there by themselves.
          float paw = gustAt(p,uWind,uTime)*smoothstep(.30,.62,vnoise(p*.045+vec2(uTime*.4,0.)));
          // The slope this point would need to mirror the sun into the eye, and the slope it has (wind waves on the swell).
          float spread;
          vec2 tilt = ripples(p, .80 + uStorm*.9 + paw*.7, spread) + g*3.;
          vec2 need = -H.xz/max(H.y,.05)*.62;
          vec2 off = tilt - need, fw = fwidth(tilt);
          // The sun is a small disc; a pixel that covers several slopes shows their sum, dimmer and wider, never a flicker.
          float disc = .00062, blurred = disc + .25*dot(fw,fw);
          // They keep to the backs of the swells in loose drifts, so there is always open water to see down through.
          float drift = mix(.12,1.,smoothstep(.36,.70,vnoise(p*vec2(.013,.030)+vec2(uTime*.05,-uTime*.09))))*mix(.35,1.,crest);
          float glint = exp(-dot(off,off)/(2.*blurred))*(disc/blurred)*uSunTint.a*(1.-uStorm*.5)*drift;
          // From far off the glints run together into the sun's road: a soft glow as wide as the slopes range.
          float glow = exp(-dot(need,need)/(2.*(spread+.006)))*uSunTint.a*(1.-uStorm*.6);
          // Pale lines wander along the swells where they tilt to the sky.
          float slope = max(.004,length(g));
          float contour = smoothstep(1.5,.3,abs(fract(h*3.2+vnoise(p*.02)*1.5)-.5)/(slope*3.2)) * smoothstep(.42,.75,vnoise(p*.017-uTime*.03));
          float white = clamp(ring,0.,1.);
          vec3 sky = mix(vec3(.10,.46,.56),vec3(.55,.84,.90),fresnel);
          // The surface takes its colour from the water it lies on: ash-grey over Cinderwater, olive over Reedmere,
          // a hard clear blue over the Sunken Stair, pale and cold over Frostmere.
          vec4 clime = texture2D(uClimes,(p-uZoneBox.xy)/uZoneBox.zw);
          sky = mix(sky,mix(vec3(.025,.070,.078),vec3(.36,.37,.37),fresnel),clime.r*.78);
          sky = mix(sky,mix(vec3(.17,.25,.10),vec3(.68,.75,.56),fresnel),clime.g*.62);
          sky = mix(sky,mix(vec3(.03,.29,.62),vec3(.50,.78,.96),fresnel),clime.b*.70);
          sky = mix(sky,mix(vec3(.30,.60,.70),vec3(.84,.94,.98),fresnel),clime.a*.50);
          float trough = smoothstep(.15,-.25,dot(N.xz,uSun.xz)*3.);
          vec3 color = mix(mix(sky,vec3(.01,.12,.15),trough*.35),vec3(.42,.80,.78),contour*.6);
          // Under threat the surface goes to slate and bruise, and the troughs go black.
          color = mix(color,mix(vec3(.05,.07,.13),vec3(.30,.26,.40),fresnel)*(1.-trough*.6),uStorm*.82);
          // Under the glints lies the sun's road: the water there takes the colour of the sun itself.
          float sheen = glow;
          color = mix(color,uSunTint.rgb,sheen*.26);
          color = mix(color,vec3(.86,.97,.95),white*(1.-uStorm*.55));
          // The glint is the sun itself seen in the water: brighter than anything else in the frame, so it glows.
          float lit = clamp(glint,0.,1.);
          color = mix(color,mix(vec3(1.),uSunTint.rgb,.5)*1.75,lit);
          color = mix(color,vec3(.03,.20,.27),paw*.45*(1.-white));
          float alpha = max(clamp(.02+fresnel*.34+trough*.07+contour*(.05+road*.16)+paw*.15+sheen*.20+uStorm*(.34+trough*.3),0.,.5+uStorm*.38),max(white*.90,lit*.96));
          // Low mist lies on the marsh in slow banks; ash floats on the cinder sea in grey flecks.
          float mist = smoothstep(.40,.76,fbm2(p*.0055+vec2(uTime*.012,-uTime*.008)))*clime.g;
          mist *= .75 + .25*vnoise(p*.03-uTime*.05);
          color = mix(color,vec3(.80,.86,.73),mist*.55);
          alpha = max(alpha,mist*.40);
          float ash = touches(p,vec2(6.,3.6),.16,23.)*clime.r*smoothstep(.35,.6,vnoise(p*.012+uTime*.01));
          color = mix(color,vec3(.50,.48,.46),ash*.75);
          alpha = max(alpha,ash*.62);
          gl_FragColor = vec4(color,alpha);
          #include <colorspace_fragment>
        }`,
    });
  }

  function create(water, canvas, sourceArt) {
    const renderer = new T.WebGLRenderer({ canvas: water, antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor('#0a3a44');
    water.dataset.renderer = 'webgl3d';
    const overlay = canvas.getContext('2d');
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, 20, 4000);
    const view = { x: 0, y: 0, width: 1, height: 1, scale: 1, dpr: 1 };
    const speciesInfo = () => globalThis.HushWorld.species;

    const hemi = new T.HemisphereLight('#c4e6fb', '#2a7f86', 1.18);
    scene.add(hemi);
    // The fill light keyed by the hour: the sky overhead, and the sea's own colour thrown back up under hulls and chins.
    const AIR = [[0, '#f2c8cc', '#3f7486'], [.12, '#c4e6fb', '#2a8f8a'], [.55, '#cfe4f6', '#2a7f86'], [.66, '#e8b0c4', '#6a5a78'], [.76, '#6a78c0', '#1c3a58'], [.90, '#5c6cb4', '#16324c'], [1, '#f2c8cc', '#3f7486']]
      .map(([h, sky, water]) => [h, new T.Color(sky), new T.Color(water)]);
    const sun = new T.DirectionalLight('#ffe7b4', 4.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -.0006;
    sun.shadow.normalBias = .6;
    Object.assign(sun.shadow.camera, { left: -460, right: 460, top: 460, bottom: -460, near: 50, far: 1900 });
    sun.shadow.camera.updateProjectionMatrix(); // culling runs before the first shadow pass
    scene.add(sun, sun.target);
    const shadowDir = new T.Vector3(), shadowSide = new T.Vector3(), shadowUp = new T.Vector3();

    // Seabed: a patch of real terrain that follows the boat.
    // (Twice as fine as it was, so the bed can carry ridges, gullies and shelves and not only slow swells of ground.)
    const GRID = 89, STEP = 20, HALF = (GRID - 1) / 2 * STEP;
    const bedGeometry = new T.PlaneGeometry(HALF * 2, HALF * 2, GRID - 1, GRID - 1);
    bedGeometry.rotateX(-Math.PI / 2);
    const bed = new T.Mesh(bedGeometry, aquatic(new T.MeshLambertMaterial({ color: '#ffffff' }), { bed: true }));
    bed.receiveShadow = true;
    bed.frustumCulled = false;
    scene.add(bed);
    const depths = new Float32Array(GRID * GRID);
    // Build the next chart in isolation. The render and collision queries see only a complete patch.
    let activeChart, nextBed;
    const smooth = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      let fx = x - ix, fy = y - iy;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const a = randomAt(ix, iy), b = randomAt(ix + 1, iy), c = randomAt(ix, iy + 1), d = randomAt(ix + 1, iy + 1);
      return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    };
    function* prepareChart(world, cx, cz) {
      const zoneX = Math.round(cx / ZCELL) * ZCELL - ZN / 2 * ZCELL;
      const zoneZ = Math.round(cz / ZCELL) * ZCELL - ZN / 2 * ZCELL;
      const from = new Float32Array(ZN * ZN * 4), kinds = new Float32Array(ZN * ZN * 4);
      for (let j = 0; j < ZN; j++) for (let i = 0; i < ZN; i++) {
        if (!i && j && j % 8 === 0) yield;
        const id = biomeOf(world, zoneX + (i + .5) * ZCELL, zoneZ + (j + .5) * ZCELL);
        from.set(WATERS[id] || WATERS.shelf, (j * ZN + i) * 4);
        if (id in CLIMES) kinds[(j * ZN + i) * 4 + CLIMES[id]] = 1;
      }
      function* blur(from) {
        let to = new Float32Array(from.length);
        for (let pass = 0; pass < 5; pass++) {
          yield;
          for (let j = 0; j < ZN; j++) for (let i = 0; i < ZN; i++) for (let k = 0; k < 4; k++) {
            let sum = 0, n = 0;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
              const a = clamp(i + di, 0, ZN - 1), b = clamp(j + dj, 0, ZN - 1);
              sum += from[(b * ZN + a) * 4 + k]; n++;
            }
            to[(j * ZN + i) * 4 + k] = sum / n;
          }
          [from, to] = [to, from];
        }
        return from;
      }
      const zoneField = yield* blur(from);
      const climeField = yield* blur(kinds);
      return { world, zoneX, zoneZ, zoneField, climeField };
    }
    function publishChart(chart) {
      activeChart = chart;
      const {zoneX, zoneZ, zoneField, climeField} = chart;
      for (let i = 0; i < ZN * ZN; i++) {
        zonePixels[i * 4] = zoneField[i * 4] * 255;
        zonePixels[i * 4 + 1] = zoneField[i * 4 + 1] * 255;
        zonePixels[i * 4 + 2] = zoneField[i * 4 + 2] * 255;
        zonePixels[i * 4 + 3] = clamp(zoneField[i * 4 + 3] / 420, 0, 1) * 255;
        for (let k = 0; k < 4; k++) climePixels[i * 4 + k] = clamp(climeField[i * 4 + k], 0, 1) * 255;
      }
      zoneTexture.needsUpdate = climeTexture.needsUpdate = true;
      shared.uZoneBox.value.set(zoneX, zoneZ, ZN * ZCELL, ZN * ZCELL);
    }
    const waters = [0, 0, 0, 95], climes = [0, 0, 0, 0];
    const sampleField = (field, out, x, z, {zoneX, zoneZ}) => {
      const gx = clamp((x - zoneX) / ZCELL - .5, 0, ZN - 1.001), gz = clamp((z - zoneZ) / ZCELL - .5, 0, ZN - 1.001);
      const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
      for (let k = 0; k < 4; k++) {
        const a = field[(iz * ZN + ix) * 4 + k], b = field[(iz * ZN + ix + 1) * 4 + k];
        const c = field[((iz + 1) * ZN + ix) * 4 + k], d = field[((iz + 1) * ZN + ix + 1) * 4 + k];
        out[k] = (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
      }
      return out;
    };
    const watersAt = (x, z, chart = activeChart) => sampleField(chart.zoneField, waters, x, z, chart);
    // How much of each shaping water a place is: [Cinderwater, Reedmere, Sunken Stair, Frostmere]. One array, reused.
    const climesAt = (x, z, chart = activeChart) => sampleField(chart.climeField, climes, x, z, chart);

    // Cinderwater's seamounts: at most one cone to a cell, its summit on a bed vertex so the mesh has a true peak.
    const CONE = 480;
    function coneAt(ci, cj) {
      if (randomAt(ci * 1.7 + 5.3, cj * 2.3 - 1.9) > .62) return null;
      const r = randomAt(ci - 31.4, cj + 12.7);
      return {
        x: Math.round((ci + .22 + .56 * randomAt(ci + 7.7, cj - 3.1)) * CONE / STEP) * STEP,
        z: Math.round((cj + .22 + .56 * randomAt(ci - 9.2, cj + 4.6)) * CONE / STEP) * STEP,
        reach: 120 + r * 90, top: 13 + randomAt(ci + 2.2, cj + 8.8) * 13,
      };
    }
    // The depth of the open bed at a place, before islands and the old city are cut into it.
    function seabed(x, z, chart = activeChart) {
      let depth = watersAt(x, z, chart)[3] * (.20 + 1.35 * smooth(x * .0034 + 11, z * .0034 - 5) ** 1.3) * (.86 + .28 * smooth(x * .013, z * .013));
      const k = climesAt(x, z, chart), cinder = k[0], mire = k[1], stair = k[2];
      {
        // Relief. The bed is not one slow ramp: spines of rock climb toward the light, the tide has cut winding gullies
        // that lie as dark ribbons through the shallows, the ground goes down in broad shelves with a slope between them,
        // and the open sand is combed into dunes.
        const base = depth;
        const ridge = 1 - Math.abs(2 * smooth(x * .0047 + 31, z * .0047 - 17) - 1), spine = clamp((ridge - .70) / .30, 0, 1);
        depth *= 1 - .44 * spine * spine * (3 - 2 * spine) * (.55 + .45 * smooth(x * .0019 + 5, z * .0019 + 50));
        const cut = Math.abs(smooth(x * .0017 + 70, z * .0017 - 33) - .5 + (smooth(x * .006 + 3, z * .006 - 8) - .5) * .06);
        const gully = 1 - clamp(cut / .05, 0, 1);
        depth += (20 + base * .5) * gully * gully * (3 - 2 * gully);
        const tread = depth / 46, level = Math.floor(tread), e = clamp((tread - level - .30) / .40, 0, 1);
        depth += (46 * (level + e * e * (3 - 2 * e)) - depth) * .5;
        depth += 2.6 * Math.sin(x * .071 + z * .043 + smooth(x * .004, z * .004) * 9) * clamp((70 - depth) / 45, 0, 1);
        depth = Math.max(Math.min(base, 9), depth);
      }
      if (stair > .01) {
        // The Sunken Stair: a winding chasm. From the rim the bed goes down in level treads and sheer risers to a floor
        // far below. The risers wander, so no step is a straight line.
        const line = smooth(x * .00085 + 40, z * .00085 - 9) + (smooth(x * .0043 - 7, z * .0043 + 3) - .5) * .20;
        const out = clamp(Math.abs(line - .5) / .27, 0, 1), fall = 1 - out * out * (3 - 2 * out);
        const raw = 80 + 338 * fall + (smooth(x * .011 + 3, z * .011 + 60) - .5) * 26;
        const rise = 62, tread = Math.floor(raw / rise), part = raw / rise - tread;
        const edge = clamp((part - .58) / .42, 0, 1);
        const stepped = clamp(rise * (tread + part * .10 + .90 * edge * edge * (3 - 2 * edge)), 30, 425);
        depth += (stepped - depth) * stair;
      }
      if (cinder > .01) {
        // Cinderwater: a lumpy field of pillow lava, and cones that climb almost to the surface with a pit in the top.
        let lifted = Math.max(16, depth - 20 * smooth(x * .019 + 80, z * .019 - 14) - 9 * smooth(x * .047, z * .047 + 5));
        const ci = Math.floor(x / CONE), cj = Math.floor(z / CONE);
        for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
          const cone = coneAt(i, j);
          if (!cone) continue;
          const d = Math.hypot(x - cone.x, z - cone.z);
          if (d >= cone.reach) continue;
          const up = (1 - d / cone.reach) ** 1.55 * (1 + (smooth(x * .03 + 9, z * .03) - .5) * .25 * Math.min(1, d / 60));
          lifted = Math.min(lifted, lifted + (cone.top - lifted) * clamp(up, 0, 1)) + 9 * clamp(1 - d / 38, 0, 1);
        }
        depth += (lifted - depth) * cinder;
      }
      // Reedmere: a mud flat with a few slow channels through it, never deep.
      if (mire > .01) depth += (8 + 16 * smooth(x * .0058 - 3, z * .0058 + 21) ** 1.6 - depth) * mire;
      return depth;
    }
    let bedX = Infinity, bedZ = Infinity, bedWorld, bedIslands = '';
    function bedAt(x, z) {
      const gx = clamp((x - bedX + HALF) / STEP, 0, GRID - 1.001);
      const gz = clamp((z - bedZ + HALF) / STEP, 0, GRID - 1.001);
      const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
      const a = depths[iz * GRID + ix], b = depths[iz * GRID + ix + 1];
      const c = depths[(iz + 1) * GRID + ix], d = depths[(iz + 1) * GRID + ix + 1];
      return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
    }

    const skirt = new T.Mesh(new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2),
      aquatic(new T.MeshLambertMaterial({ color: '#16302c' })));
    skirt.position.y = -460;
    scene.add(skirt);

    const sea = new T.Mesh(new T.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2), waterMaterial());
    sea.renderOrder = 5;
    scene.add(sea);
    const rings = Array.from({ length: 24 }, () => ({ x: 0, z: 0, age: 0, life: 0, reach: 0, strength: 0 }));
    let ringCursor = 0;
    function ripple(x, z, reach = 34, life = 1.5, strength = .8, start = 0) {
      Object.assign(rings[ringCursor], { x, z, age: 0, life, reach, strength, start });
      ringCursor = (ringCursor + 1) % rings.length;
    }

    // Scenery scattered over the bed and the surface.
    const rockMaterial = aquatic(new T.MeshLambertMaterial({ color: '#ffffff' }), { rock: true });
    const rockShapes = [1, 2, 3, 7, 8].map(seed => {
      const mesh = new T.InstancedMesh(boulderGeometry(seed), rockMaterial, 420);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    });
    const bladeGeometry = new T.PlaneGeometry(5, 34, 1, 6);
    bladeGeometry.translate(0, 17, 0);
    {
      const at = bladeGeometry.attributes.position;
      for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) * (1 - at.getY(i) / 40));
    }
    const weeds = new T.InstancedMesh(bladeGeometry,
      aquatic(new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide }), { sway: true }), 3200);
    const tubes = new T.InstancedMesh(new T.CylinderGeometry(2.2, 1.7, 14, 8, 1, true),
      aquatic(new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide })), 900);
    const corals = new T.InstancedMesh(tuftGeometry(4),
      aquatic(new T.MeshLambertMaterial({ color: '#ffffff' })), 520);
    // Only rigid, opaque batches with no gl_InstanceID animation can safely be compacted.
    // Keep an immutable copy of the scatter data, including rocks that can return on a camera turn.
    const rigidBatches = [...rockShapes, corals].map(mesh => {
      mesh.geometry.computeBoundingSphere();
      const capacity = mesh.instanceMatrix.count;
      return {mesh, count: 0, matrices: new Float32Array(capacity * 16), colors: new Float32Array(capacity * 3),
        bounds: Array.from({length: capacity}, () => new T.Sphere()), indices: new Int32Array(capacity)};
    });
    const viewVolume = new T.Frustum(), clipMatrix = new T.Matrix4();
    function rememberScenery() {
      for (const batch of rigidBatches) {
        const {mesh, matrices, colors, bounds, indices} = batch;
        batch.count = mesh.count;
        if (!mesh.count) continue;
        matrices.set(mesh.instanceMatrix.array);
        colors.set(mesh.instanceColor.array);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, clipMatrix);
          bounds[i].copy(mesh.geometry.boundingSphere).applyMatrix4(clipMatrix);
          bounds[i].radius += 1; // conservative margin at the screen and shadow-map edges
          indices[i] = i;
        }
      }
    }
    function cullScenery() {
      camera.updateMatrixWorld();
      viewVolume.setFromProjectionMatrix(clipMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      // Offscreen objects can still cast a visible shadow. Use this frame's snapped light camera.
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
      const shadowVolume = sun.shadow.getFrustum();
      for (const {mesh, matrices, colors, count, bounds, indices} of rigidBatches) {
        let visible = 0, changed = false;
        for (let i = 0; i < count; i++) {
          if (!viewVolume.intersectsSphere(bounds[i]) && !shadowVolume.intersectsSphere(bounds[i])) continue;
          if (indices[visible] !== i) {
            indices[visible] = i;
            for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[visible * 16 + k] = matrices[i * 16 + k];
            for (let k = 0; k < 3; k++) mesh.instanceColor.array[visible * 3 + k] = colors[i * 3 + k];
            changed = true;
          }
          visible++;
        }
        mesh.count = visible;
        if (changed) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
    }
    const padGeometry = new T.CircleGeometry(1, 22, .32, TAU - .64);
    padGeometry.rotateX(-Math.PI / 2);
    const padSpots = [];   // where the lily pads lie, for the frogs and dragonflies (scenery3d.js)
    const pads = new T.InstancedMesh(padGeometry, floating(new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide })), 1900);
    const petalGeometry = new T.ConeGeometry(.5, 1.5, 5);
    petalGeometry.translate(0, .75, 0);
    const blooms = new T.InstancedMesh(petalGeometry, floating(new T.MeshLambertMaterial({ color: '#ffffff' })), 1400);
    // Reedmere. A reed stand is one piece: a fistful of tapering blades rooted in the mud, olive at the water and straw at
    // the tip, three of them carrying a brown cattail. A duckweed mat is a ragged green raft.
    const reedGeometry = (() => {
      const positions = [], colors = [], index = [];
      const low = new T.Color('#3d5a24'), high = new T.Color('#c9c26a'), head = new T.Color('#5a3418'), shade = new T.Color();
      const vertex = (x, y, z, c) => { positions.push(x, y, z); colors.push(c.r, c.g, c.b); return positions.length / 3 - 1; };
      for (let b = 0; b < 9; b++) {
        const a = b * 2.4 + randomAt(b, 3) * .8, out = 1 + randomAt(b, 9) * 4.5, tall = 30 * (.55 + randomAt(b, 17) * .45);
        const bx = Math.cos(a) * out, bz = Math.sin(a) * out, lean = .05 + randomAt(b, 23) * .16, face = randomAt(b, 31) * TAU;
        const wx = Math.cos(face), wz = Math.sin(face), cattail = b % 3 === 0;
        let last = null;
        for (let s = 0; s <= 5; s++) {
          const t = s / 5, wide = (cattail ? .34 : .95) * (1 - t * .9) + .06, y = t * tall;
          const px = bx + Math.cos(a) * lean * t * t * tall, pz = bz + Math.sin(a) * lean * t * t * tall;
          shade.copy(low).lerp(high, t * t * .9 + randomAt(b, s) * .1);
          const left = vertex(px - wx * wide, y, pz - wz * wide, shade), right = vertex(px + wx * wide, y, pz + wz * wide, shade);
          if (last !== null) index.push(last, last + 1, left, left, last + 1, right);
          last = left;
        }
        if (cattail) {
          const y0 = tall * .74, y1 = tall * .90, at = t => [bx + Math.cos(a) * lean * t * t * tall, bz + Math.sin(a) * lean * t * t * tall];
          const [x0, z0] = at(.74), [x1, z1] = at(.90), first = positions.length / 3;
          for (let k = 0; k < 5; k++) {
            const turn = k / 5 * TAU, c = Math.cos(turn) * .62, s = Math.sin(turn) * .62;
            vertex(x0 + c, y0, z0 + s, head); vertex(x1 + c, y1, z1 + s, head);
          }
          for (let k = 0; k < 5; k++) { const m = first + k * 2, n = first + (k + 1) % 5 * 2; index.push(m, n, m + 1, m + 1, n, n + 1); }
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      return geometry;
    })();
    const reeds = new T.InstancedMesh(reedGeometry,
      aquatic(new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide, vertexColors: true }), { sway: true }), 1500);
    const matGeometry = (() => {
      const shape = [0, 0, 0], index = [];
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * TAU, far = .62 + .38 * randomAt(k, 41) * (k % 2 ? 1 : .7);
        shape.push(Math.cos(a) * far, 0, Math.sin(a) * far * .8);
        index.push(0, 1 + (k + 1) % 16, 1 + k);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(shape, 3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      return geometry;
    })();
    const mats = new T.InstancedMesh(matGeometry, floating(new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide })), 420);
    for (const mesh of [weeds, tubes, corals, pads, blooms, reeds, mats]) {
      mesh.frustumCulled = false;
      mesh.castShadow = mesh !== weeds && mesh !== mats;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    const reefFish = new T.InstancedMesh(null, aquatic(new T.MeshLambertMaterial({ color: '#ffffff' }), { shoal: true }), 1500);
    reefFish.frustumCulled = false;
    const dummy = new T.Object3D();
    dummy.rotation.order = 'YXZ';
    const tint = new T.Color();

    const rockCells = new Map();
    const noteRock = (x, z, reach, top) => {
      const key = Math.floor(x / 64) + ',' + Math.floor(z / 64);
      if (!rockCells.has(key)) rockCells.set(key, []);
      rockCells.get(key).push([x, z, reach, top]);
    };
    // The highest thing standing on the bed within `reach` of a spot (as a height, negative below the surface), or null.
    function standingAt(x, z, reach) {
      let top = null;
      const cx = Math.floor(x / 64), cz = Math.floor(z / 64);
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
        const list = rockCells.get(i + ',' + j);
        if (list) for (const r of list) {
          const d = Math.hypot(x - r[0], z - r[1]);
          if (d < r[2] + reach) { const h = r[3] - Math.max(0, d - reach) / r[2] * 6; if (top === null || h > top) top = h; }
        }
      }
      return top;
    }
    // The nearest stone whose edge is within `within` of a spot: [x, z, reach, top], or null. Pebbles do not count.
    function rockNear(x, z, within) {
      let best = null, bestD = within;
      const cx = Math.floor(x / 64), cz = Math.floor(z / 64);
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
        const list = rockCells.get(i + ',' + j);
        if (list) for (const r of list) { const d = Math.hypot(x - r[0], z - r[1]) - r[2]; if (r[2] > 9 && d < bestD) { bestD = d; best = r; } }
      }
      return best;
    }
    function scatter(world, islands, port) {
      rockCells.clear();
      const counts = new Map([...rockShapes, weeds, tubes, corals, pads, blooms, reefFish, reeds, mats].map(mesh => [mesh, 0]));
      padSpots.length = 0;
      const fishTints = ['#ff8a2a', '#ffd23f', '#f4f1e6', '#49b6ff', '#ff5a3c', '#ffe9a8'];
      const place = (mesh, x, y, z, sx, sy, sz, turn, color, tiltX = 0, tiltZ = 0) => {
        const n = counts.get(mesh);
        if (n >= mesh.instanceMatrix.count) return;
        dummy.position.set(x, y, z);
        dummy.rotation.set(tiltX, turn, tiltZ);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, tint.set(color));
        counts.set(mesh, n + 1);
      };
      const blocked = (x, z, margin) => islands.some(i => Math.hypot(x - i.x, z - i.y) < i.size * .42 + margin)
        || Math.hypot(x - port.x, z - port.y) < 58 + margin;
      const cell = 58;
      const x0 = Math.floor((bedX - 720) / cell), x1 = Math.ceil((bedX + 720) / cell);
      const z0 = Math.floor((bedZ - 760) / cell), z1 = Math.ceil((bedZ + 560) / cell);
      const greens = ['#3f9a4c', '#5fb955', '#2f7f52', '#7cc45a'];
      const padGreens = ['#7fd64e', '#9be35a', '#5fc452', '#b6ea62', '#4fb35a'];
      const greys = ['#8f8f86', '#84877f', '#9b998c', '#787d76'];
      for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) {
        const r = randomAt(i * 1.31 + 3, j * 1.77 - 8);
        const r2 = randomAt(i + 51, j - 17);
        const r3 = randomAt(i - 23, j + 77);
        const x = (i + .15 + r2 * .7) * cell, z = (j + .15 + r3 * .7) * cell;
        const [chl, silt, , usual] = watersAt(x, z);
        const deepness = clamp((usual - 120) / 90, 0, 1);
        const deep = deepness > .6;
        const floor = -bedAt(x, z);
        const [cinder, mire, stair, frost] = climesAt(x, z);
        // Habitat: rock, coral and sponge gather into reefs with open sand between; weed stands in groves; pads keep to sheltered shallows.
        const reef = clamp((smooth(x * .0065 + 3, z * .0065 + 8) - .44) / .26, 0, 1);
        const grove = clamp((smooth(x * .005 - 20, z * .005 + 31) - .50) / .28, 0, 1);
        // Cinderwater is strewn with pillow lava (the stone shader turns it to basalt); the mud of Reedmere has little stone.
        if (r < (.07 + reef * .62 + silt * .10 + cinder * .30) * (1 - deepness * .75) * (1 - mire * .7) && !blocked(x, z, 18)) {
          const big = r2 > .72;
          const size = big ? 21 + r3 * r3 * 40 : 7 + r3 * 12;
          // Loose rocks stay under the keel: only islands break the surface, because only islands stop the boat.
          const tall = Math.min(size * (.55 + r2 * .5), Math.max(3, (-floor - 5) / .98));
          place(rockShapes[Math.floor(randomAt(i + 9, j - 4) * 4.99)], x, floor + tall * .12, z, size * (1 + r * .6), tall, size, r3 * TAU, greys[Math.floor(r2 * 3.99)]);
          noteRock(x, z, size * (1 + r * .3), floor + tall * 1.1);
          if (big && floor > -75) {
            const shoalSize = r2 > .88 ? 2 + Math.floor(r * 3) : 0;
            for (let k = 0; k < shoalSize; k++) {
              const scale = 2.2 + randomAt(i + k * 5, j - k) * 2.4;
              place(reefFish, x, floor + tall * .8 + 4 + randomAt(k, i * j) * Math.min(14, -floor * .3), z, scale, scale, scale, 0, fishTints[Math.floor(r2 * 5.99 + k * .34) % 6]);
            }
          }
          for (let k = 0; k < (big ? 3 : 1); k++) {
            const a = randomAt(i + k, j * 3) * TAU, d = size * (1.1 + randomAt(k, i + j) * .9);
            const s = 4 + randomAt(i * 2 + k, j) * 7;
            place(rockShapes[Math.abs(i + j + k) % 5], x + Math.cos(a) * d, -bedAt(x + Math.cos(a) * d, z + Math.sin(a) * d) + s * .1, z + Math.sin(a) * d, s * 1.2, s * .7, s, a, greys[k % 4]);
          }
        }
        if (stair > .3 && r3 < .5 + stair * .4) {
          // The Sunken Stair: weed hangs in curtains from the lip of each riser.
          const gx = bedAt(x + 20, z) - bedAt(x - 20, z), gz = bedAt(x, z + 20) - bedAt(x, z - 20), drop = Math.hypot(gx, gz);
          if (drop > 22) {
            const ux = -gx / drop, uz = -gz / drop;
            const lipX = x + ux * 16, lipZ = z + uz * 16, lip = -Math.min(bedAt(x + ux * 30, z + uz * 30), bedAt(lipX, lipZ)) - 1;
            const strands = 4 + Math.floor(r * 5);
            for (let k = 0; k < strands; k++) {
              const along = (randomAt(i + k * 3, j - k) - .5) * 52, back = randomAt(k, i - j) * 8;
              const tall = Math.min(drop * 1.4, 70) / 34 * (.45 + randomAt(i - k, j + k * 2) * .55);
              place(weeds, lipX - uz * along - ux * back, lip - back * .5, lipZ + ux * along - uz * back, 1.5, tall, 1.5,
                randomAt(i + k, j) * TAU, ['#2f7f6a', '#3f9a72', '#2a6a5c', '#57a878'][(i + k) & 3], Math.PI);
            }
          }
        }
        if (deep) continue;
        const lush = (.05 + chl * .22 + grove * .55 + reef * .10) * (1 - cinder * .85);
        if (r3 < lush) {
          const wx = (i + randomAt(i, j + 5) * .9) * cell, wz = (j + randomAt(i + 5, j) * .9) * cell;
          if (!blocked(wx, wz, 4)) {
            const blades = 3 + Math.floor(randomAt(i * 5, j * 7) * (4 + chl * 4));
            const bottom = -bedAt(wx, wz);
            for (let k = 0; k < blades; k++) {
              const a = randomAt(i + k * 3, j - k) * TAU, d = randomAt(k, i - j) * 11;
              // Kelp grows up through the gloom toward the light; its tips are what you see first.
              const tall = Math.min((-bottom - 5) / 34, (-bottom / 34) * (.30 + chl * .45 + randomAt(i - k, j + k * 2) * .30));
              place(weeds, wx + Math.cos(a) * d, bottom - 1, wz + Math.sin(a) * d, 1.2, tall, 1.2, a, greens[(i + k) & 3]);
            }
          }
        }
        // Nothing soft grows on the cinder beds.
        if (cinder > .25 && randomAt(i * 4.1 + 6, j * 2.9 - 2) < cinder * 1.2) {
        } else if (r2 < .13 && reef > .35) {
          const tx = (i + .5 + (r - .5) * .6) * cell, tz = (j + .5 + (r3 - .5) * .6) * cell;
          if (!blocked(tx, tz, 6)) {
            const bottom = -bedAt(tx, tz);
            const sponge = r3 > .5 ? ['#d9a35c', '#c98a48', '#e6b873'] : ['#8a7bb8', '#a08fd0', '#7568a6'];
            for (let k = 0; k < 4 + Math.floor(r * 4); k++) {
              const a = k * 1.9 + r * 6, d = 2 + k * 1.3;
              const tall = .7 + randomAt(k + i, j) * .9;
              place(tubes, tx + Math.cos(a) * d, bottom + tall * 6, tz + Math.sin(a) * d, 1, tall, 1, a, sponge[k % 3], Math.cos(a) * .16, Math.sin(a) * .16);
            }
          }
        } else if (r2 > .80 && reef > .25) {
          const cx = (i + .5 + (r3 - .5) * .7) * cell, cz = (j + .5 + (r - .5) * .7) * cell;
          if (!blocked(cx, cz, 6)) {
            const s = 6 + r * 9;
            place(corals, cx, -bedAt(cx, cz) + s * .35, cz, s * 1.25, s * .6, s * 1.1, r * TAU, r > .5 ? '#4fb08a' : '#6bbf6f');
            noteRock(cx, cz, s * 1.3, -bedAt(cx, cz) + s * .95);
            place(corals, cx + s, -bedAt(cx + s, cz + 3) + s * .25, cz + 3, s * .8, s * .45, s * .75, r3 * TAU, '#3f9c7e');
          }
        }
        if (mire > .15) {
          // Reedmere: reeds and cattails stand in beds with open leads between; duckweed rafts lie in the lee of them.
          const beds = clamp((smooth(x * .0085 + 14, z * .0085 - 6) - .36) / .22, 0, 1);
          if (randomAt(i * 1.9 - 7, j * 2.7 + 13) < mire * (.10 + beds * .62)) {
            const stands = 3 + Math.floor(r2 * 4);
            for (let k = 0; k < stands; k++) {
              const a = randomAt(i + k * 7, j - k * 3) * TAU, d = Math.sqrt(randomAt(k * 5 + i, j + k)) * 30;
              const rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d;
              if (blocked(rx, rz, 2)) continue;
              const under = bedAt(rx, rz), grow = .8 + randomAt(i - k, j + k * 5) * .75;
              // Rooted in the mud, so the stand is stretched by the water it has to climb through.
              place(reeds, rx, -under - 1, rz, 1 + grow * .5, (under + 16 + grow * 16) / 30, 1 + grow * .5, a * 2,
                ['#ffffff', '#e9f0c8', '#d6e2b0', '#f4e9c0'][(i + k) & 3]);
            }
          }
          if (randomAt(i * 3.1 + 2, j * 1.3 - 9) < mire * (.08 + beds * .16 + grove * .14)) {
            const rafts = 3 + Math.floor(r * 4);
            for (let k = 0; k < rafts; k++) {
              const a = randomAt(i * 5 + k, j * 7 - k) * TAU, d = randomAt(k + i, j * 3 + k) * 30, size = 4.5 + randomAt(k - i, j + k) ** 2 * 11;
              const mx = x + Math.cos(a) * d, mz = z + Math.sin(a) * d;
              if (!blocked(mx, mz, 0)) place(mats, mx, .3 + k * .09, mz, size, 1, size * (.6 + r3 * .5), a * 3, ['#86a83a', '#9dbb48', '#6f9638', '#7fa040'][Math.abs(i + k * 3) % 4]);
            }
          }
        }
        const padChance = floor > -42 ? (.012 + grove * .15 + mire * .16) * (1 - deepness) * (1 - cinder) * (1 - frost) : 0;
        if (randomAt(i * 2.3 + 11, j * 1.9 + 4) < padChance) {
          const px = (i + .5) * cell, pz = (j + .5) * cell;
          const count = 2 + Math.floor(r * 4);
          for (let k = 0; k < count; k++) {
            const a = randomAt(i * 3 + k, j * 5 + 1) * TAU, d = 6 + Math.sqrt(randomAt(i * 7 + 2, j * 3 + k)) * 44;
            const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
            if (blocked(x, z, -4)) continue;
            const size = 5 + randomAt(k + i, j - k) * 7;
            place(pads, x, .8 + k * .28, z, size, 1, size, a * 3, padGreens[Math.abs(i + j + k) % 5]);
            padSpots.push([x, z, size]);
            if (randomAt(k * 9 + i, j) > .80) {
              const pink = randomAt(i, k + j) > .45 ? '#f6a9c8' : '#fff4ee';
              for (let petal = 0; petal < 7; petal++) {
                const turn = petal / 7 * TAU;
                place(blooms, x, 1.1 + k * .28, z, size * .34, size * .42, size * .34, turn, pink, Math.sin(turn) * .0 + .78, 0);
              }
              place(blooms, x, 1.2 + k * .28, z, size * .22, size * .3, size * .22, 0, '#ffd75a');
            }
          }
        }
      }
      for (const [mesh, count] of counts) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      rememberScenery();
    }

    const cityKey = state => (state.landmarks || []).filter(m => m.kind === 'metropolis' || m.kind === 'graveyard').map(m => m.id).join();
    // The lie of the bed never changes, and most of each new patch overlaps the last: keep what has been worked out.
    const bedSeen = new Map();
    // The bed moves in 160-unit steps. Start staging once the first step is crossed.
    // Speculative depths stay private so a U-turn cannot poison the chart-dependent cache.
    function* prepareBed(patch) {
      const {world, cx, cz} = patch;
      patch.chart = yield* prepareChart(world, cx, cz);
      for (let j = 0; j < GRID; j++) {
        if (j % 3 === 0) yield;
        const z = cz - HALF + j * STEP;
        for (let i = 0; i < GRID; i++) {
          const x = cx - HALF + i * STEP;
          if (Math.abs(x - bedX) > HALF || Math.abs(z - bedZ) > HALF)
            patch.depths[j * GRID + i] = seabed(x, z, patch.chart);
        }
      }
    }
    function warmBed(world, sx, sz) {
      if (sx === bedX && sz === bedZ) return;
      const dx = anchorX - bedX, dz = anchorZ - 120 - bedZ;
      const cx = sx + (Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) * 160 : 0);
      const cz = sz + (Math.abs(dx) < Math.abs(dz) ? Math.sign(dz) * 160 : 0);
      if (!nextBed || nextBed.cx !== cx || nextBed.cz !== cz) {
        nextBed = {world, cx, cz, depths: new Float64Array(GRID * GRID).fill(NaN)};
        nextBed.work = prepareBed(nextBed);
      }
      if (!nextBed.work) return;
      const until = performance.now() + .45;
      do {
        if (nextBed.work.next().done) { nextBed.work = null; break; }
      } while (performance.now() < until);
    }
    function rebuildBed(world, state, cx, cz) {
      if (world !== bedWorld || bedSeen.size > 60000) bedSeen.clear();
      const cities = (state.landmarks || []).filter(m => m.kind === 'metropolis'), pits = (state.landmarks || []).filter(m => m.kind === 'graveyard');
      bedX = cx; bedZ = cz; bedWorld = world;
      bedIslands = state.islands.map(i => i.id).join() + cityKey(state);
      const target = nextBed?.world === world && nextBed.cx === cx && nextBed.cz === cz ? nextBed : null;
      nextBed = null;
      // Teleports and sudden course changes can outrun staging. Finish the chart synchronously.
      if (target) {
        while (!target.chart) target.work.next();
        publishChart(target.chart);
      } else if (!activeChart || activeChart.world !== world ||
                 activeChart.zoneX !== (Math.round(cx / ZCELL) - ZN / 2) * ZCELL ||
                 activeChart.zoneZ !== (Math.round(cz / ZCELL) - ZN / 2) * ZCELL) {
        const work = prepareChart(world, cx, cz);
        let result;
        do { result = work.next(); } while (!result.done);
        publishChart(result.value);
      }
      const at = bedGeometry.attributes.position;
      for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
        const x = cx - HALF + i * STEP, z = cz - HALF + j * STEP;
        const key = x + ',' + z;
        let depth = bedSeen.get(key);
        if (depth === undefined) {
          const staged = target?.depths[j * GRID + i];
          depth = Number.isFinite(staged) ? staged : seabed(x, z);
          bedSeen.set(key, depth);
        }
        // The old city stands in a basin: its streets are a long way down.
        for (const city of cities) depth = Math.max(depth, 310 * clamp((1050 - Math.hypot(x - city.x, z - city.y)) / 330, 0, 1));
        // The graveyard of ships lies over a pit with no floor to be seen: the bed falls away at its rim and is gone.
        for (const pit of pits) depth = Math.max(depth, 520 * clamp(((pit.radius || 900) - Math.hypot(x - pit.x, z - pit.y)) / 260, 0, 1) ** 1.4);
        for (const island of state.islands) {
          const edge = Math.hypot(x - island.x, z - island.y) - island.size * .40;
          depth = Math.min(depth, Math.max(-6, 5 + edge * .42));
        }
        depths[j * GRID + i] = depth;
        at.setXYZ(j * GRID + i, x, -depth, z);
      }
      at.needsUpdate = true;
      bedGeometry.computeVertexNormals();
      scatter(world, state.islands, state.port);
    }

    // Islands: piles of big boulders with moss on top.
    const islandGroups = new Map();
    const islandRock = aquatic(new T.MeshLambertMaterial({ color: '#b3aa98' }), { rock: true });
    const islandMoss = aquatic(new T.MeshLambertMaterial({ color: '#6f9f42' }), { moss: true });
    const mossShapes = [2, 5, 9].map(tuftGeometry);
    const canopy = ['#1f4f29', '#4a8833', '#9cc650'].map(color => aquatic(new T.MeshLambertMaterial({ color }), { moss: true }));
    const islandTrunk = new T.MeshLambertMaterial({ color: '#6b4a2e' });
    const trunkShape = new T.CylinderGeometry(.7, 1, 1, 6).translate(0, .5, 0);
    const islandSand = aquatic(new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true }));
    const islandShapes = [4, 5, 6].map(boulderGeometry);
    // Where the sea meets the island: a broken line of foam that creeps up the sand and slides back.
    const surf = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: shared.uTime },
      vertexShader: `varying vec2 vUv; varying vec2 vAt;
        void main() { vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vAt = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec2 vAt;
        ${noiseGLSL}
        void main() {
          float lap = .34 + .10*sin(uTime*.75+vnoise(vAt*.022)*7.) + (vnoise(vAt*.085)-.5)*.30;
          float gap = smoothstep(.28,.55,vnoise(vAt*.11+uTime*.06));
          float first = smoothstep(.12,.03,abs(vUv.y-lap))*gap;
          float second = smoothstep(.06,.01,abs(vUv.y-lap-.30))*smoothstep(.50,.72,vnoise(vAt*.07-uTime*.05+9.))*.55;
          gl_FragColor = vec4(vec3(.88,.97,.93),max(first,second)*.82);
          #include <colorspace_fragment>
        }`,
    });
    function buildIsland(island) {
      const group = new T.Group();
      const reach = island.size * .36, own = [];
      const lean = randomAt(island.x, island.y) * TAU;
      const shoreAt = a => reach * (1.02 + .13 * Math.sin(a * 2 + lean) + .07 * Math.sin(a * 3 - lean * 2) + .045 * Math.sin(a * 7 + lean * 5));
      {
        // Sand: dry in the middle, wet at the edge, then sloping away under the water with no rim.
        const around = 56, stops = [0, .45, .75, .9, 1, 1.12, 1.35, 1.7, 2.1];
        const positions = [], colors = [], index = [];
        const pale = new T.Color('#d3c393'), wet = new T.Color('#96875f'), under = new T.Color().setRGB(.24, .40, .30), shade = new T.Color();
        stops.forEach((q, r) => {
          for (let k = 0; k <= around; k++) {
            const a = k / around * TAU, far = shoreAt(a) * q;
            const y = q <= 1 ? 2.8 * (1 - q * q) : -(q - 1) * reach * .55 - (q - 1) * 5;
            positions.push(Math.cos(a) * far, y, Math.sin(a) * far);
            shade.copy(pale).lerp(wet, clamp((q - .72) / .28, 0, 1)).lerp(under, clamp((q - 1.02) / .4, 0, 1));
            colors.push(shade.r, shade.g, shade.b);
            if (r && k) { const n = r * (around + 1) + k, m = n - around - 1; index.push(m - 1, m, n - 1, n - 1, m, n); }
          }
        });
        const beach = new T.BufferGeometry();
        beach.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        beach.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        beach.setIndex(index);
        beach.computeVertexNormals();
        const sand = new T.Mesh(beach, islandSand);
        sand.receiveShadow = true;
        const edge = [], edgeUv = [], edgeIndex = [];
        for (let k = 0; k <= around; k++) {
          const a = k / around * TAU, far = shoreAt(a);
          for (const side of [0, 1]) {
            const d = side ? far + 15 + reach * .10 : far - 6;
            edge.push(Math.cos(a) * d, .45, Math.sin(a) * d);
            edgeUv.push(k / around, side);
          }
          if (k) { const n = k * 2; edgeIndex.push(n - 2, n - 1, n, n, n - 1, n + 1); }
        }
        const foamLine = new T.BufferGeometry();
        foamLine.setAttribute('position', new T.Float32BufferAttribute(edge, 3));
        foamLine.setAttribute('uv', new T.Float32BufferAttribute(edgeUv, 2));
        foamLine.setIndex(edgeIndex);
        const foam = new T.Mesh(foamLine, surf);
        foam.renderOrder = 6;
        own.push(beach, foamLine);
        group.add(sand, foam);
      }
      const rocks = [];
      // How high the island's stone stands at a spot, so that whatever grows there grows on top of it.
      const groundAt = (x, z) => rocks.reduce((high, o) => { const q = 1 - ((x - o.x) / o.sx) ** 2 - ((z - o.z) / o.sz) ** 2; return q > 0 ? Math.max(high, o.y + o.sy * Math.sqrt(q) * .92) : high; }, 1.5);
      const stone = (shape, x, y, z, sx, sy, sz, turn, material) => {
        if (material === islandRock) rocks.push({ x, y, z, sx, sy, sz });
        const mesh = new T.Mesh((material === islandMoss ? mossShapes : islandShapes)[shape % 3], material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        mesh.rotation.y = turn;
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      };
      const count = 5 + Math.floor(island.size / 38);
      for (let k = 0; k < count; k++) {
        const r1 = randomAt(island.x + k * 7, island.y - k), r2 = randomAt(island.y + k, island.x * .5 + k * 3);
        const a = k / count * TAU + r1, d = k ? reach * (.25 + r2 * .50) : 0;
        const size = reach * (k ? .30 + r1 * .32 : .62);
        const tall = size * (.60 + r2 * .60);
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        stone(k, x, tall * .1, z, size * 1.1, tall, size, r1 * TAU, islandRock);
        if (r2 > .3 || !k) for (let j = 0; j < 3; j++) {
          const b = r1 * TAU + j * 2.2, off = j ? size * .42 : 0, s = size * (j ? .34 : .52);
          // lying on the rock as a mat, not standing on it as a bush
          stone(k + j, x + Math.cos(b) * off, tall * (j ? .90 : 1.0), z + Math.sin(b) * off, s, s * .3, s * .9, r2 * TAU + j, islandMoss);
        }
      }
      // A grove on anything big enough to hold soil: dark crowns underneath, lit crowns on the sunward side.
      if (island.size > 96) {
        const trees = 2 + Math.floor(island.size / 40);
        // All the wood on the island is one instanced mesh: roots that grip, a bent trunk, a limb up into every clump.
        const wood = new T.InstancedMesh(trunkShape, islandTrunk, trees * 30);
        const from = new T.Vector3(), to = new T.Vector3(), way = new T.Vector3(), up = new T.Vector3(0, 1, 0), turn = new T.Quaternion(), girth = new T.Vector3(), place = new T.Matrix4();
        let limbs = 0;
        const limb = (a, b, r) => {
          from.fromArray(a); to.fromArray(b); way.subVectors(to, from);
          const long = way.length() || 1;
          turn.setFromUnitVectors(up, way.divideScalar(long));
          wood.setMatrixAt(limbs++, place.compose(from, turn, girth.set(r, long, r)));
        };
        for (let k = 0; k < trees; k++) {
          const r1 = randomAt(island.x - k * 11, island.y + k * 5), r2 = randomAt(island.y - k * 3, island.x + k * 13);
          const a = r1 * TAU * 3, d = reach * (.06 + r2 * .5);
          const x = Math.cos(a) * d, z = Math.sin(a) * d;
          const crown = 7 + r1 * 5 + reach * .05, ground = groundAt(x, z), tall = ground + crown * 1.7 + r2 * 9;
          const thick = 1.8 + crown * .13, bx = x + (r2 - .5) * crown * .5, bz = z + (r1 - .5) * crown * .5, fork = [x, tall * .7, z];
          limb([x, ground - 4, z], [bx, ground + (tall * .7 - ground) * .55, bz], thick);
          limb([bx, ground + (tall * .7 - ground) * .52, bz], fork, thick * .72);
          // Roots crawl over the soil and dive into it, each one crooked in its own way.
          for (let j = 0; j < 5; j++) {
            const jitter = randomAt(k + j, island.x), b = r1 * TAU + j * TAU / 5 + jitter * .7, far = thick * (2.4 + jitter * 2.2);
            let last = [x, ground + thick * .9, z];
            [[.34, .34, .62], [.66, .08, .42], [1, -.7, .26]].forEach(([reach, high, wide], n) => {
              const turn = b + Math.sin(jitter * 17 + n * 2.3) * .42;
              const rx = x + Math.cos(turn) * far * reach, rz = z + Math.sin(turn) * far * reach;
              const next = [rx, groundAt(rx, rz) + thick * high, rz];
              limb(last, next, thick * wide);
              last = next;
            });
          }
          [[0, 0, 0, 1, 0], [.34, .30, -.26, .74, 1], [.52, .54, -.42, .46, 2]].forEach(([ox, oy, oz, s, tone], j) => {
            const leaf = new T.Mesh(mossShapes[(k + j) % 3], canopy[tone]);
            leaf.position.set(x + ox * crown, tall + oy * crown - crown * .2, z + oz * crown);
            leaf.scale.set(crown * s, crown * s * .62, crown * s * .92);
            leaf.rotation.y = r2 * TAU + j;
            leaf.castShadow = leaf.receiveShadow = true;
            group.add(leaf);
            // the limb that holds it, and a twig off that limb
            const end = leaf.position.toArray(), half = [(fork[0] + end[0]) / 2, (fork[1] + end[1]) / 2 - crown * .06, (fork[2] + end[2]) / 2];
            limb(fork, half, thick * .46);
            limb(half, end, thick * .3);
            limb(half, [half[0] + (end[2] - fork[2]) * .5 + crown * .2, half[1] + crown * .22, half[2] - (end[0] - fork[0]) * .5], thick * .2);
          });
        }
        wood.count = limbs; wood.castShadow = true; wood.frustumCulled = false;
        own.push(wood); group.add(wood);
      }
      // Stones that have rolled down to the waterline break up the shore.
      for (let k = 0; k < 9; k++) {
        const r1 = randomAt(island.y - k * 3, island.x + k), r2 = randomAt(island.x - k, island.y + k * 5);
        const a = k / 9 * TAU + r1 * 1.3, size = 3 + reach * (.05 + r2 * r2 * .15), d = shoreAt(a) * (.90 + r1 * .12);
        stone(k, Math.cos(a) * d, -size * .1, Math.sin(a) * d, size * 1.25, size * (.7 + r1 * .4), size, r2 * TAU, islandRock);
      }
      group.userData.own = own;
      group.position.set(island.x, 0, island.y);
      scene.add(group);
      return group;
    }
    function touchesIsland(island, x, y) {
      return Math.hypot(x - island.x, y - island.y) < island.size * .36 + 9;
    }

    const dock = new T.Group();
    {
      const plank = new T.MeshLambertMaterial({ color: '#c49a62' });
      const dark = aquatic(new T.MeshLambertMaterial({ color: '#6a5038' }));
      for (let i = 0; i < 13; i++) {
        const board = new T.Mesh(new T.BoxGeometry(5.2, 1.4, 22), plank);
        board.position.set(-36 + i * 6, 7, (i % 2) * .8);
        board.castShadow = board.receiveShadow = true;
        dock.add(board);
      }
      for (const [x, z] of [[-34, -9], [-34, 9], [0, -9], [0, 9], [34, -9], [34, 9]]) {
        const post = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, 46, 8), dark);
        post.position.set(x, -12, z);
        post.castShadow = true;
        dock.add(post);
      }
      const pole = new T.Mesh(new T.CylinderGeometry(.7, .7, 30, 6), dark);
      pole.position.set(30, 22, -9);
      const flag = new T.Mesh(new T.PlaneGeometry(14, 8), new T.MeshLambertMaterial({ color: '#d9603f', side: T.DoubleSide }));
      flag.position.set(37, 32, -9);
      dock.add(pole, flag);
      {
        // Mosslight Keep: a raft of old hulls and stilts grown into a small fortress. Shipwright's crane, lamp tower,
        // roofs, awnings, lantern lines. It stands behind the pier, out of the way of the boat.
        const keep = new T.Group();
        keep.position.set(-6, 0, -118);
        keep.scale.setScalar(1.7);
        const mat = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
        const deck = mat('#b98f5c'), timber = mat('#7a5a3c'), wall = mat('#d8cdb4'), tile = mat('#2f8f84'), tile2 = mat('#c8573a'), cloth = mat('#e8b64a', { side: T.DoubleSide });
        const glow = new T.MeshBasicMaterial({ color: '#ffd778' }), stoneM = aquatic(mat('#8f8a7c'), { rock: true }), mossM = mat('#5f9a4a');
        const put = (geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; keep.add(m); return m; };
        // Three decks on stilts.
        put(new T.CylinderGeometry(52, 56, 5, 8), deck, 0, 6, 0, 0, .39);
        put(new T.CylinderGeometry(30, 32, 4, 8), deck, -64, 5, 18, 0, .2);
        put(new T.CylinderGeometry(24, 26, 4, 6), deck, 62, 5, 10);
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; put(new T.CylinderGeometry(2.4, 2.8, 50, 7), aquatic(mat('#5a4634')), Math.cos(a) * 46, -18, Math.sin(a) * 46); }
        for (const [x, z] of [[-64, 18], [-82, 30], [-50, 2], [62, 10], [78, 22], [50, -4]]) put(new T.CylinderGeometry(2.2, 2.6, 50, 7), aquatic(mat('#5a4634')), x, -19, z);
        // A stone footing left from something older, mossed over.
        put(new T.CylinderGeometry(22, 26, 14, 9), stoneM, 0, 12, -8);
        put(new T.SphereGeometry(8, 8, 6), mossM, -16, 17, -2).scale.set(1.4, .5, 1);
        put(new T.SphereGeometry(6, 8, 6), mossM, 14, 18, -18).scale.set(1.3, .5, 1.2);
        // The lamp tower: three storeys, each smaller, each roofed.
        let y = 19;
        for (const [r, h] of [[15, 20], [11.5, 16], [8, 13]]) {
          put(new T.CylinderGeometry(r, r + 1.5, h, 8), wall, 0, y + h / 2, -8, 0, .39);
          for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .39; put(new T.BoxGeometry(3.4, 5, .8), glow, Math.cos(a) * (r + .9), y + h * .55, -8 + Math.sin(a) * (r + .9), 0, -a + Math.PI / 2); }
          y += h;
          put(new T.ConeGeometry(r + 7, 6, 8), y > 60 ? tile2 : tile, 0, y + 2.5, -8, 0, .39);
          y += 3.5;
        }
        put(new T.SphereGeometry(4.2, 12, 9), glow, 0, y + 6, -8);
        put(new T.CylinderGeometry(.6, .6, 8, 5), timber, 0, y + 2, -8);
        // The shipwright's shed and crane on the west deck, with a hull on the slip.
        put(new T.BoxGeometry(26, 12, 18), wall, -66, 13, 22);
        put(new T.ConeGeometry(21, 9, 4), tile2, -66, 23.5, 22, 0, Math.PI / 4).scale.set(1, 1, .75);
        put(new T.BoxGeometry(5, 7, .8), glow, -66, 12, 31.2);
        put(new T.CylinderGeometry(1.4, 1.8, 44, 6), timber, -44, 29, 4);
        put(new T.CylinderGeometry(1, 1, 40, 6), timber, -30, 50, 12, 0, .5, 1.25);
        put(new T.CylinderGeometry(.25, .25, 26, 4), mat('#2a2622'), -15, 43, 20);
        put(new T.BoxGeometry(5, 4, 5), timber, -15, 29, 20);
        put(new T.BoxGeometry(22, 4, 8), mat('#a84a2c'), -40, 10, -14, 0, .6, .12);
        // A market under awnings on the east deck.
        for (const [x, z, c] of [[56, 2, cloth], [70, 18, mat('#d9603f', { side: T.DoubleSide })], [52, 22, mat('#3f8fa8', { side: T.DoubleSide })]]) {
          put(new T.BoxGeometry(11, 5, 8), timber, x, 9.5, z);
          put(new T.ConeGeometry(10, 5, 4), c, x, 18, z, 0, Math.PI / 4);
          for (const [dx, dz] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) put(new T.CylinderGeometry(.4, .4, 9, 4), timber, x + dx, 12, z + dz);
        }
        // Barrels, crates, coiled rope, a rack of drying fish.
        for (let k = 0; k < 9; k++) { const a = k * 1.9, d = 30 + (k % 3) * 6; put(k % 2 ? new T.CylinderGeometry(2.6, 2.6, 5.5, 9) : new T.BoxGeometry(5, 4.5, 5), k % 3 ? timber : mat('#a8743e'), Math.cos(a) * d, 11, Math.sin(a) * d * .8 + 6, 0, a); }
        put(new T.BoxGeometry(20, .8, .8), timber, 28, 20, 30);
        for (const x of [18, 38]) put(new T.CylinderGeometry(.5, .5, 12, 5), timber, x, 14, 30);
        for (let k = 0; k < 6; k++) put(new T.ConeGeometry(1.1, 5, 5), mat(k % 2 ? '#e8a23a' : '#c9d4d0'), 20 + k * 3.2, 17, 30, Math.PI);
        // Lantern lines from the tower to the far decks, and a rail of posts round the main deck.
        for (const [tx, tz] of [[-66, 22], [62, 10], [20, 44], [-30, 40]]) for (let k = 1; k < 7; k++) {
          const u = k / 7, sag = Math.sin(u * Math.PI) * 9;
          put(new T.SphereGeometry(1.5, 7, 5), k % 2 ? glow : new T.MeshBasicMaterial({ color: '#ff8a4a' }), tx * u, 62 - 40 * u - sag, -8 + (tz + 8) * u);
        }
        for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; if (Math.sin(a) > .55) continue; put(new T.CylinderGeometry(.7, .7, 6, 5), timber, Math.cos(a) * 50, 11.5, Math.sin(a) * 50); }
        // Banners.
        for (const [x, z, c] of [[-22, 30, '#d9603f'], [22, 34, '#e8b64a']]) { put(new T.CylinderGeometry(.6, .6, 26, 5), timber, x, 21, z); put(new T.PlaneGeometry(7, 16), mat(c, { side: T.DoubleSide }), x + 4, 25, z); }
        // The gangway down to the pier.
        put(new T.BoxGeometry(12, 1.4, 34), deck, 6, 7.2, 58);
        dock.add(keep);
      }
      dock.rotation.y = .25;
      scene.add(dock);
    }

    const parts = hullParts();
    const skiff = buildBoat(parts, { hull: '#b9763c', deck: '#dcae6c', trim: '#cf4a2c', crew: true });
    scene.add(skiff.group);
    const mast = new T.Group();
    {
      const pole = new T.Mesh(new T.CylinderGeometry(.9, 1.1, 46, 8), new T.MeshLambertMaterial({ color: '#8a6a44' }));
      pole.position.set(4, 30, 0);
      const sailShape = new T.BufferGeometry();
      sailShape.setAttribute('position', new T.Float32BufferAttribute([4, 52, 0, 4, 12, 0, -26, 13, 6], 3));
      sailShape.computeVertexNormals();
      const sail = new T.Mesh(sailShape, new T.MeshLambertMaterial({ color: '#f1e6c2', side: T.DoubleSide }));
      pole.castShadow = sail.castShadow = true;
      mast.add(pole, sail);
      mast.visible = false;
      skiff.group.add(mast);
    }
    // The bow gun is built again whenever its tier changes: longer, thicker, more banded, then brass, jade, ice and star iron,
    // a loader's cog from the fifth and a lance at the muzzle from the seventh.
    const launcher = new T.Group();
    const GUN_LOOKS = [['#4a4f54', '#9aa0a4'], ['#b08a3a', '#e8c060'], ['#8a4a2a', '#ffb050'], ['#7a2a1e', '#ff6a3a'], ['#d8c070', '#fff6c0'], ['#3a8a6a', '#d8ffe6'], ['#9ad0ee', '#e6fbff'], ['#7a5ac8', '#ffffff']];
    let gunShown = -1;
    function dressGun(tier) {
      if (tier === gunShown) return;
      gunShown = tier;
      launcher.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      launcher.clear();
      const n = clamp(tier, 1, 8) - 1, [metal, bright] = GUN_LOOKS[n];
      const iron = new T.MeshLambertMaterial({ color: metal }), trim = new T.MeshLambertMaterial({ color: bright, emissive: n >= 4 ? bright : '#000000', emissiveIntensity: n >= 4 ? .4 : 0 });
      const wood = new T.MeshLambertMaterial({ color: '#6f4a2c' });
      const long = 12 + n * 1.7, fat = 1.6 + n * .17, put = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; launcher.add(mesh); return mesh; };
      put(new T.Mesh(new T.CylinderGeometry(fat * .8, fat * 1.15, long, 10).rotateZ(-Math.PI / 2), iron), long * .12, 0, 0);
      put(new T.Mesh(new T.SphereGeometry(fat * 1.2, 8, 6), iron), -long * .4, 0, 0);
      const bands = 2 + (n >> 1);
      for (let k = 0; k < bands; k++) put(new T.Mesh(new T.TorusGeometry(fat * 1.08, .34, 6, 12).rotateY(Math.PI / 2), trim), -long * .3 + k * long * .72 / (bands - 1), 0, 0);
      put(new T.Mesh(new T.TorusGeometry(fat * .92, .5, 6, 12).rotateY(Math.PI / 2), trim), long * .62, 0, 0);
      put(new T.Mesh(new T.BoxGeometry(7 + n * .5, 2, 4.6 + n * .2), wood), -1, -fat - .9, 0);
      for (const side of [-1, 1]) for (const along of [-1, 1]) put(new T.Mesh(new T.CylinderGeometry(1.5, 1.5, .9, 8).rotateX(Math.PI / 2), wood), -1 + along * 2.6, -fat - 1.6, side * (2.6 + n * .1));
      if (n >= 4) put(new T.Mesh(new T.TorusGeometry(2.1, .5, 5, 8), trim), -long * .2, fat + 1.6, 0);
      if (n >= 6) put(new T.Mesh(new T.ConeGeometry(fat * .85, 5.5, 6).rotateZ(-Math.PI / 2), trim), long * .62 + 3, 0, 0);
      if (n >= 7) for (const side of [-1, 1]) put(new T.Mesh(new T.OctahedronGeometry(1.3), trim), long * .3, .4, side * (fat + 1.5));
    }
    dressGun(1);
    launcher.position.set(27, 12.5, 0);
    launcher.rotation.z = .16;
    launcher.visible = false;
    skiff.group.add(launcher);

    // The boat's look: paint and size, rig, and whatever has been bolted, strapped or tied on.
    const dressing = new T.Group();
    skiff.group.add(dressing);
    let dressed = '', boatLong = 1, boatBeam = 1, mountSwim = null, stacks = [], plainRig = true, smokeAt = 0, sparkAt = 0;
    const tintOf = new Map();
    const matte = (color, glow) => {
      const key = color + (glow || '');
      if (!tintOf.has(key)) tintOf.set(key, new T.MeshLambertMaterial({ color, side: T.DoubleSide, emissive: glow || '#000000' }));
      return tintOf.get(key);
    };
    const kit3 = { box: new T.BoxGeometry(1, 1, 1), rod: new T.CylinderGeometry(.5, .5, 1, 10), ball: new T.SphereGeometry(.5, 12, 9),
      cone: new T.ConeGeometry(.5, 1, 4), arc: new T.TorusGeometry(1, .09, 6, 14, Math.PI), sheet: new T.PlaneGeometry(1, 1) };
    const smoke = Array.from({ length: 12 }, () => {
      const mesh = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ color: '#e8e4dc', map: globalThis.HushPuffMap(T), transparent: true, opacity: 0, depthWrite: false }));
      mesh.rotation.set(-.95, 0, Math.random() * 6.3);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, age: 9, life: 1, x: 0, z: 0 };
    });
    let tryBoat = null;
    const shownBoat = (state) => (tryBoat && globalThis.HushBoats?.byId[tryBoat] ? tryBoat : state.boatId);
    function dressBoat(state) {
      const worn = id => Boolean(state.wearing?.[id]);
      const boatId = shownBoat(state);
      const key = boatId + '|' + Object.keys(state.wearing || {}).filter(worn).join();
      if (key === dressed) return;
      const look = globalThis.HushBoats?.byId[boatId]?.look || {};
      let body = null;
      if (look.mount) {
        body = bodyOf({ species: look.mount, phase: 1 });
        if (!body) return;
      }
      dressed = key;
      dressing.clear();
      mountSwim = null;
      stacks = [];
      plainRig = !look.mount && !look.sails && !look.funnels && !look.roof && !look.tower && !look.kites;
      const L = boatLong = look.mount ? 1 : look.long || 1, W = boatBeam = look.mount ? 1 : look.beam || 1;
      const { shell, paint: coat } = skiff.group.userData;
      coat.wood.color.set(look.hull || '#b9763c');
      coat.plank.color.set(look.deck || '#dcae6c');
      coat.trim.color.set(look.trim || '#cf4a2c');
      coat.trim.emissive.set(look.glow ? '#1f8a70' : '#000000');
      for (const mesh of shell) {
        mesh.userData.home ??= mesh.position.clone();
        const home = mesh.userData.home;
        mesh.visible = !look.mount;
        mesh.position.set(home.x * L, home.y, home.z * W);
        if (home.lengthSq() === 0) mesh.scale.set(L, 1 + (L - 1) * .45, W);
      }
      const piece = (geometry, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
        const mesh = new T.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        mesh.rotation.set(rx, ry, rz);
        mesh.castShadow = true;
        dressing.add(mesh);
        return mesh;
      };
      let seat = 6;
      if (body) {
        // Not a hull at all: the painted animal itself, swimming, with a blanket for a saddle.
        body.group.scale.setScalar(look.mountSize);
        body.mesh.geometry.computeBoundingBox();
        const top = body.mesh.geometry.boundingBox.max.y * look.mountSize * (look.still ? 1 : .8);
        body.group.position.y = -top * .55;
        dressing.add(body.group);
        mountSwim = body;
        seat = top * .45 - .5;
        if (!look.still) piece(kit3.box, matte('#c8402a'), -6, seat - .6, 0, 17, 1.4, 15);
      }
      const crew = skiff.crew;
      crew.figure.position.set(look.mount ? -6 : -23 * L, seat, 0);
      if (crew.hero) { crew.hero.group.position.copy(crew.figure.position); crew.heroHome = crew.figure.position.clone(); }
      crew.scull.visible = !look.mount && !crew.hero;
      crew.scull.position.x = -36 * L;
      crew.lantern.position.x = 37.5 * L;
      crew.pole.position.x = 22 * L;
      crew.lantern.visible = crew.pole.visible = !look.mount;
      crew.bird.position.set(look.mount ? 14 : 14 * L, look.mount ? seat + 4 : 11.6, look.mount ? 0 : 11.5 * W);
      launcher.position.x = look.mount ? 12 : 27 * L;
      launcher.position.y = look.mount ? seat + 4 : 12.5;
      crew.lamp.material.color.set(worn('bluelamp') ? '#7ae8ff' : '#ffd768');
      crew.lamp.material.emissive.set(worn('bluelamp') ? '#1a9ad8' : '#e09a18');
      wornGold = worn('goldhat');
      const timberTint = matte('#6a4a30'), red = matte('#d83a2a'), white = matte('#f6f2e8'), bone = matte('#f4f0dc'), gold = matte('#f0c040', '#6a4a08');
      for (let i = 0; i < (look.sails || 0); i++) {
        const n = look.sails, x = (n === 1 ? 2 : -16 + i * 34 / (n - 1)) * L, tall = 44 + (n > 2 && i === 1 ? 12 : 0) + L * 4;
        piece(kit3.rod, timberTint, x, tall / 2 + 4, 0, 1.6, tall, 1.6);
        piece(kit3.sheet, matte(look.cloth || '#f1e6c2'), x - 1.5, tall * .58 + 4, 0, 27 * W, tall * .7, 1, 0, Math.PI / 2 + .22, 0);
        piece(kit3.rod, timberTint, x - 1, tall * .93 + 4, 0, 1, 29 * W, 1, Math.PI / 2, .22, 0);
        // Two bands of the trim colour across the cloth and a round badge on the mainsail.
        for (const side of [-1.95, -1.05]) {
          piece(kit3.sheet, matte(look.trim || '#cf4a2c'), x + side, tall * .36 + 4, 0, 27 * W, tall * .07, 1, 0, Math.PI / 2 + .22, 0);
          piece(kit3.sheet, matte(look.trim || '#cf4a2c'), x + side, tall * .8 + 4, 0, 27 * W, tall * .05, 1, 0, Math.PI / 2 + .22, 0);
          if (i === 0) piece(new T.CircleGeometry(1, 20), matte(look.hull || '#b9763c'), x + side * 1.02, tall * .58 + 4, 0, 6.5 * W, 6.5 * W, 1, 0, Math.PI / 2 + .22, 0).material.side = T.DoubleSide;
        }
      }
      if (!look.mount) {
        // Every hull carries a carved figurehead and a pennant at the stern, so no two read the same from afar.
        const pick = [...boatId].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 5, bx = 45 * L;
        const tint = matte(look.trim || '#cf4a2c'), ball = new T.SphereGeometry(1, 12, 9), cone = new T.ConeGeometry(1, 1, 8), ink = matte('#17181c'), spark = new T.MeshBasicMaterial({ color: '#ffd768' });
        if (pick === 0) {
          // A fish's head, mouth open, with a comb down the back of it.
          piece(ball, tint, bx, 11, 0, 7, 5.6, 5.2);
          piece(ball, gold, bx + 6, 9.4, 0, 2.2, 1.4, 3.6);
          for (const z of [-1, 1]) { piece(ball, white, bx + 2.6, 13.2, z * 4.2, 1.9, 1.9, 1.1); piece(ball, ink, bx + 3.1, 13.4, z * 4.9, 1, 1, .6); }
          for (let k = 0; k < 3; k++) piece(cone, gold, bx - 1 - k * 3, 17 - k, 0, 1.2, 5 - k, 1.2, 0, 0, .5);
        } else if (pick === 1) {
          // A dragon's neck and head with two horns and lit eyes.
          piece(kit3.rod, tint, bx - 2, 13, 0, 4.4, 15, 4.4, 0, 0, -.55);
          piece(ball, tint, bx + 5.5, 20, 0, 5.4, 3.4, 3.4);
          piece(ball, gold, bx + 9.6, 19, 0, 1.6, 1.3, 2.2);
          for (const z of [-1, 1]) { piece(cone, bone, bx + 2.2, 24.4, z * 1.9, 1, 6, 1, 0, 0, .7); piece(ball, spark, bx + 6.4, 21.2, z * 2.9, .9, .9, .6); }
          for (let k = 0; k < 4; k++) piece(cone, gold, bx - 5 + k * 2.2, 10.5 + k * 3, 0, 1, 3.4, 1, 0, 0, .9);
        } else if (pick === 2) {
          // A horned skull lashed to the stem.
          piece(ball, bone, bx, 12, 0, 4.6, 4.2, 3.8);
          piece(ball, bone, bx + 3.6, 10, 0, 2.6, 2.2, 2.4);
          for (const z of [-1, 1]) {
            piece(ball, ink, bx + 2.8, 12.8, z * 2.4, 1.2, 1.3, .8);
            piece(new T.TorusGeometry(3.2, .95, 6, 12, 4.2), bone, bx - 1.4, 13.5, z * 5.2, 1, 1, 1, 0, z * .5, .6);
          }
        } else if (pick === 3) {
          // A crane: long white neck, gold bill, a red cap.
          piece(kit3.rod, white, bx - 1, 15, 0, 2.2, 17, 2.2, 0, 0, -.32);
          piece(ball, white, bx + 3.4, 23.6, 0, 3.2, 2.5, 2.5);
          piece(cone, gold, bx + 8.4, 23.2, 0, 1.1, 6.6, 1.1, 0, 0, -Math.PI / 2);
          piece(ball, red, bx + 2.8, 25.6, 0, 1.6, .9, 1.5);
          for (const z of [-1, 1]) piece(ball, ink, bx + 4.6, 24.2, z * 2.2, .6, .6, .4);
        } else {
          // A curled prow with a lamp hung in the curl.
          piece(new T.TorusGeometry(5, 1.3, 7, 16, 4.6), tint, bx + .5, 15, 0, 1, 1, 1, 0, 0, 1.2);
          piece(ball, spark, bx + .5, 15, 0, 2, 2, 2);
          piece(ball, gold, bx + .5, 17.6, 0, 1.2, .7, 1.2);
        }
        piece(kit3.rod, timberTint, -41 * L, 16, 0, .9, 19, .9);
        piece(kit3.sheet, tint, -46.5 * L, 23.5, 0, 10, 4.2, 1).material.side = T.DoubleSide;
        piece(kit3.sheet, white, -46.5 * L, 21.4, 0, 10, 1.1, 1).material.side = T.DoubleSide;
      }
      if (look.funnels || look.roof) piece(kit3.box, matte(look.deck || '#dcae6c'), 2 * L, 9.5, 0, 24 * L, 8, 15 * W);
      for (let i = 0; i < (look.funnels || 0); i++) {
        const x = (2 - i * 12) * L;
        piece(kit3.rod, matte('#2a2a2e'), x, 21, 0, 7, 22, 7);
        piece(kit3.rod, red, x, 28, 0, 7.5, 3, 7.5);
        stacks.push(x);
      }
      if (look.paddles) for (const side of [-1, 1]) {
        piece(kit3.rod, matte('#8a3a2a'), -6, 6, side * 13.5 * W, 21, 3.4, 21, Math.PI / 2);
        for (let k = 0; k < 4; k++) piece(kit3.box, matte('#e6c88a'), -6, 6, side * 13.5 * W, 20, 1.4, 3.8, k * Math.PI / 4, 0, Math.PI / 2);
      }
      for (let i = 0; i < (look.cannons || 0); i++) {
        const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), rows = Math.ceil(look.cannons / 2);
        piece(kit3.rod, matte('#2a2e30'), (rows === 1 ? 4 : -14 + row * 30 / (rows - 1)) * L, 9.5, side * 11.5 * W, 2.8, 10, 2.8, Math.PI / 2);
      }
      for (let i = 0; i < (look.lamps || 0); i++) {
        const a = i / look.lamps * TAU + .4;
        piece(kit3.box, matte('#ffd768', '#e09a18'), Math.cos(a) * 30 * L, 13.5, Math.sin(a) * 10.5 * W, 2.8, 3.6, 2.8);
      }
      if (look.eyes) for (const side of [-1, 1]) {
        piece(kit3.ball, white, 30 * L, 7, side * 6.6 * W, 5.5, 5.5, 1.5);
        piece(kit3.ball, matte('#111111'), 31 * L, 7, side * 7.2 * W, 2.6, 2.6, 1.2);
      }
      if (look.swan) {
        piece(kit3.rod, white, 35 * L, 21, 0, 4.6, 27, 4.6, 0, 0, -.32);
        piece(kit3.ball, white, 40 * L + 3, 35, 0, 9, 8, 8);
        piece(kit3.cone, matte('#f0a03a'), 40 * L + 10, 34, 0, 4, 8, 4, 0, 0, -Math.PI / 2);
        for (const side of [-1, 1]) piece(kit3.ball, white, -6 * L, 11, side * 13 * W, 46 * L, 13, 5, 0, side * .12, 0);
      }
      if (look.tower) {
        piece(kit3.rod, white, -2, 25, 0, 9, 34, 9);
        piece(kit3.rod, red, -2, 24, 0, 9.4, 8, 9.4);
        piece(kit3.ball, matte('#fff2b0', '#ffd24a'), -2, 45, 0, 8.5, 8.5, 8.5);
        piece(kit3.cone, red, -2, 52, 0, 13, 6, 13, 0, Math.PI / 4);
      }
      if (look.roof) piece(kit3.cone, matte(look.trim || '#2f5a4a'), 2 * L, 19, 0, 46 * L, 11, 30 * W, 0, Math.PI / 4);
      for (let i = 0; i < (look.kites || 0); i++) {
        piece(kit3.sheet, matte(['#e8432a', '#f0c040', '#2f9ad8'][i % 3]), 70 + i * 26, 58 + i * 16, (i - 1) * 22, 17, 23, 1, -Math.PI / 2 + .5, 0, Math.PI / 4);
        piece(kit3.rod, white, 35 + i * 13 + 10, 34 + i * 8, (i - 1) * 11, .3, 78 + i * 30, .3, 0, 0, -1 + i * .04);
      }
      if (look.bell) {
        piece(kit3.rod, matte('#3a2a20'), -22 * L, 16, 0, 2.4, 30, 2.4, 0, 0, .5);
        piece(kit3.ball, matte('#d9a83a'), -33 * L, 13, 0, 18, 20, 18);
        piece(kit3.ball, matte('#7ae8ff', '#1a9ad8'), -33 * L, 14, 8.6, 7, 7, 2);
      }
      if (look.winch) {
        piece(kit3.rod, matte('#3a3a3a'), -20 * L, 22, 0, 2.2, 40, 2.2, 0, 0, .7);
        piece(kit3.box, matte('#5a4a3a'), -8 * L, 9, 0, 9, 7, 9);
      }
      if (look.bones) {
        for (let i = 0; i < 7; i++) piece(kit3.arc, bone, (-26 + i * 9) * L, 3, 0, 12.5 * W, 15, 12.5 * W, 0, Math.PI / 2);
        piece(kit3.ball, bone, 41 * L, 13, 0, 14, 9, 9);
        for (const side of [-1, 1]) piece(kit3.cone, bone, 36 * L, 20, side * 4, 3, 13, 3, 0, 0, .6);
      }
      if (look.dragon) {
        piece(kit3.box, matte('#1e6a4a'), 42 * L, 18, 0, 15, 9, 9, 0, 0, .3);
        piece(kit3.cone, gold, 51 * L, 21, 0, 6, 12, 6, 0, 0, -Math.PI / 2 + .3);
        for (const side of [-1, 1]) piece(kit3.cone, gold, 38 * L, 27, side * 4, 3, 13, 3, 0, 0, .7);
        piece(kit3.sheet, red, -40 * L, 16, 0, 16, 18, 1, 0, 0, .4);
      }
      if (worn('pennant')) {
        piece(kit3.rod, timberTint, -34 * L, 22, 0, 1, 30, 1);
        piece(kit3.sheet, matte('#e2452c'), -34 * L - 20, 34, 0, 38, 5, 1);
      }
      if (worn('garland')) for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU;
        piece(kit3.ball, matte('#fff8ea'), Math.cos(a) * 35 * L, 9.6, Math.sin(a) * 11.6 * W, 2.5, 2.5, 2.5);
      }
      if (worn('figurehead')) {
        piece(kit3.ball, gold, 41 * L, 12.5, 0, 11, 5, 4, 0, 0, .5);
        piece(kit3.cone, gold, 35 * L, 9, 0, 6, 7, 2, 0, 0, 2.2);
      }
      if (worn('kitetail')) for (let i = 0; i < 5; i++) {
        piece(kit3.sheet, matte(['#e8432a', '#f0c040', '#2f9ad8', '#7ae8a0', '#f08ad0'][i]), -58 * L - i * 18, 30 + i * 9, Math.sin(i * 1.7) * 8, 9, 12, 1, -Math.PI / 2 + .5, 0, Math.PI / 4);
      }
    }

    const lineMaterial = new T.LineBasicMaterial({ color: '#fff6dc', transparent: true, opacity: .9 });
    const strand = () => {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(16 * 3), 3));
      const line = new T.Line(geometry, lineMaterial);
      line.frustumCulled = false;
      line.visible = false;
      scene.add(line);
      return line;
    };
    const fishingStrand = strand(), towStrand = strand(), harpoonStrand = strand();
    function hang(line, ax, ay, az, bx, by, bz, sag) {
      const at = line.geometry.attributes.position;
      for (let i = 0; i < 16; i++) {
        const t = i / 15;
        at.setXYZ(i, ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(Math.PI * t) * sag, az + (bz - az) * t);
      }
      at.needsUpdate = true;
      line.visible = true;
    }
    const rod = new T.Mesh(new T.CylinderGeometry(.35, .7, 44, 6), new T.MeshLambertMaterial({ color: '#7a5632' }));
    rod.geometry.translate(0, 22, 0);
    rod.position.set(-21, 17, 0);
    rod.rotation.z = -1.05;
    rod.visible = false;
    skiff.group.add(rod);
    const float = new T.Group();
    {
      const top = new T.Mesh(new T.SphereGeometry(3, 12, 8, 0, TAU, 0, Math.PI / 2), new T.MeshLambertMaterial({ color: '#e8452e' }));
      const bottom = new T.Mesh(new T.SphereGeometry(3, 12, 8, 0, TAU, Math.PI / 2, Math.PI / 2), aquatic(new T.MeshLambertMaterial({ color: '#fffaf0' })));
      float.add(top, bottom);
      float.visible = false;
      scene.add(float);
    }

    // Painted creatures swim as flat cut-outs beneath the surface.
    const art = {};
    const pending = new Set();
    function requestArt(id) {
      for (const key of [id]) {
        if (art[key] || pending.has(key) || !sourceArt[key]) continue;
        pending.add(key);
        loadImage(sourceArt[key]).then(image => { art[key] = image; }).catch(() => {});
      }
    }
    const habitOf = id => {
      const data = speciesInfo()[id] || {};
      return data.motion || (id === 'cairnback' || id === 'drowncoil' ? 'leviathan' : id === 'lilyray' ? 'ray'
        : id === 'mossback' ? 'shell' : id === 'lanternnewt' ? 'newt' : id === 'ribbonscale' ? 'coil' : 'fish');
    };
    // Things ridden rather than caught have no entry in the world's species list.
    const mounts = {
      koimount: { name: 'koi', palette: ['#f6f0e6', '#e2562a', '#ffffff', '#f2902e'], look: { mark: 'koi' } },
      lilyraft: { name: 'lily pad', plan: 'pad', palette: ['#6fc24c', '#2f7a3c', '#b6ea62', '#f6a9c8'] },
    };
    const lifeOf = id => speciesInfo()[id] || mounts[id] || {};
    const menagerie = globalThis.HushCreatures.create(T, { aquatic });
    const savedPalettes = globalThis.HushPalette || {};
    const palettes = {};
    // A model for this animal, or null while its painting (the source of its colours) is still loading.
    function bodyOf(entity) {
      const data = lifeOf(entity.species);
      if (savedPalettes[entity.species]) palettes[entity.species] = savedPalettes[entity.species];
      else if (menagerie.needsArt(data) && sourceArt[entity.species]) {
        requestArt(entity.species);
        if (!art[entity.species]) return null;
        palettes[entity.species] ??= menagerie.paletteFrom(art[entity.species]);
      }
      if (globalThis.HushOdd?.has(entity.species)) {
        const odd = globalThis.HushOdd.build(T, entity.species, Math.abs(Math.round(entity.x * 3 + entity.y * 7)) % 9973, { material: aquatic });
        return realmFx ? realmFx.adopt(odd) : odd;
      }
      return menagerie.make(entity, data, palettes[entity.species]);
    }
    // The trader: a kitchen and tea house on the back of an old turtle. Striped awnings, a lantern at every post,
    // a brass kettle for a finial, a crooked stove pipe, a string of flags to the mast.
    function buildEatery() {
      const g = new T.Group(), lam = c => new T.MeshLambertMaterial({ color: c }), lit = c => new T.MeshBasicMaterial({ color: c }), turn = Math.PI * 2;
      const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
      const skirt = (rTop, rBot, h, n, c1, c2, x, y, z) => {
        const geo = new T.CylinderGeometry(rTop, rBot, h, n, 1, true).toNonIndexed(), pos = geo.attributes.position, col = [], a = new T.Color(c1), b = new T.Color(c2);
        for (let i = 0; i < pos.count; i += 3) {
          const ang = Math.atan2(pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2), pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2));
          const c = Math.floor((ang / turn + 1) * n + .001) % 2 ? a : b;
          for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b);
        }
        geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        geo.computeVertexNormals();
        const m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
        m.position.set(x, y, z); m.castShadow = true; g.add(m);
      };
      // The beast itself: an old tortoise that wades the sea floor, slow as a tide, head high, a lantern hung before its nose.
      {
        const hide = (c) => aquatic(new T.MeshLambertMaterial({ color: c, flatShading: true }));
        const skin = hide('#7f8c58'), fold = hide('#58653c'), horn = hide('#ece2c0'), ink = new T.MeshBasicMaterial({ color: '#14140f' }), amber = new T.MeshBasicMaterial({ color: '#f2b53a' });
        const base = new T.IcosahedronGeometry(1, 4).toNonIndexed(), p = base.attributes.position, pos = [], col = [], cells = [];
        for (let k = 0; k < 5; k++) cells.push([-.72 + k * .36, .95, 0]);
        for (let k = 0; k < 4; k++) for (const side of [-1, 1]) cells.push([-.54 + k * .36, .6, side * .62]);
        for (let k = 0; k < 14; k++) { const a = k / 14 * turn; cells.push([Math.cos(a) * .97, .1, Math.sin(a) * .97]); }
        for (const q of cells) { const l = Math.hypot(q[0], q[1], q[2]); q[0] /= l; q[1] /= l; q[2] /= l; }
        const pale = new T.Color('#c2b86a'), mid = new T.Color('#6f8140'), seam = new T.Color('#2f3d1d'), moss = new T.Color('#4f9a4a'), c = new T.Color();
        for (let i = 0; i < p.count; i += 3) {
          const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
          if (cy < -.34) continue;
          let d1 = 9, d2 = 9;
          for (const q of cells) { const d = Math.hypot(cx - q[0], cy - q[1], cz - q[2]); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
          const lip = d2 - d1 < .05, bump = lip ? .985 : 1 + clamp(.2 - d1, 0, .2) * .28;
          if (lip) c.copy(seam); else { c.copy(mid).lerp(pale, clamp(1 - d1 * 4.2, 0, 1)); if (randomAt(i, 4.7) > .86 && cy < .5) c.lerp(moss, .7); }
          for (let q = 0; q < 3; q++) { pos.push(p.getX(i + q) * bump, p.getY(i + q) * bump, p.getZ(i + q) * bump); col.push(c.r, c.g, c.b); }
        }
        const dome = new T.BufferGeometry();
        dome.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); dome.setAttribute('color', new T.Float32BufferAttribute(col, 3)); dome.computeVertexNormals();
        const shell = new T.Mesh(dome, aquatic(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
        shell.scale.set(39, 17, 32); shell.position.y = -8.4; shell.castShadow = true; g.add(shell);
        const lip = new T.Mesh(new T.TorusGeometry(1, .09, 5, 22), fold);
        lip.rotation.x = Math.PI / 2; lip.scale.set(38.5, 31.5, 26); lip.position.y = -11.5; g.add(lip);
        const legs = [];
        for (const [lx, lz] of [[24, 19], [24, -19], [-24, 19], [-24, -19]]) {
          const leg = new T.Group(); leg.position.set(lx, -9, lz);
          const shank = new T.Mesh(new T.CylinderGeometry(6.6, 7.8, 30, 7), skin); shank.position.y = -15;
          const knee = new T.Mesh(new T.CylinderGeometry(7.4, 7, 5, 7), fold); knee.position.y = -6;
          const foot = new T.Mesh(new T.CylinderGeometry(8.6, 9.6, 4.6, 7), fold); foot.position.y = -31;
          leg.add(shank, knee, foot);
          for (let k = -1; k <= 1; k++) { const claw = new T.Mesh(new T.ConeGeometry(1.6, 5, 4), horn); claw.rotation.z = -Math.PI / 2; claw.position.set(9.4, -32, k * 4.6); leg.add(claw); }
          leg.children.forEach(m => { m.castShadow = true; });
          leg.userData.home = -9; g.add(leg); legs.push(leg);
        }
        const neck = new T.Group(); neck.position.set(33, -4, 0);
        for (let k = 0; k < 4; k++) { const ring = new T.Mesh(new T.CylinderGeometry(6.2 - k * .5, 7 - k * .5, 7.4, 8), k % 2 ? fold : skin); ring.position.set(k * 4.6, k * 4.4, 0); ring.rotation.z = -.82; ring.castShadow = true; neck.add(ring); }
        const head = new T.Group(); head.position.set(19, 18.5, 0);
        const skull = new T.Mesh(new T.IcosahedronGeometry(1, 1), skin); skull.scale.set(9.2, 6.2, 7.2); skull.castShadow = true;
        const beak = new T.Mesh(new T.ConeGeometry(4.6, 8, 5), fold); beak.rotation.z = -Math.PI / 2 - .25; beak.position.set(9.4, -1.4, 0);
        const jaw = new T.Mesh(new T.BoxGeometry(9, 1.6, 8), fold); jaw.position.set(4, -4.6, 0);
        head.add(skull, beak, jaw);
        const lids = [];
        for (const side of [-1, 1]) {
          const eye = new T.Mesh(new T.SphereGeometry(1.9, 8, 6), amber); eye.position.set(3.4, 1.9, side * 6.1);
          const pupil = new T.Mesh(new T.SphereGeometry(1, 6, 5), ink); pupil.position.set(3.9, 1.9, side * 7.3);
          const lid = new T.Mesh(new T.SphereGeometry(2.3, 8, 5, 0, turn, 0, Math.PI * .5), fold); lid.position.set(3.4, 2.1, side * 6.1); lid.rotation.x = side * .5;
          const brow = new T.Mesh(new T.BoxGeometry(6, 1.3, 2.2), fold); brow.position.set(3.2, 4.2, side * 5.4); brow.rotation.y = side * .2;
          head.add(eye, pupil, lid, brow); lids.push(lid);
        }
        // A rod lashed to its crown, and the lantern it has followed for a hundred years.
        const rodPole = new T.Mesh(new T.CylinderGeometry(.5, .7, 26, 5), new T.MeshLambertMaterial({ color: '#5b3a25' })); rodPole.rotation.z = -1.25; rodPole.position.set(10, 9.4, 0);
        const lamp = new T.Group(); lamp.position.set(22, 13, 0);
        const cord = new T.Mesh(new T.CylinderGeometry(.18, .18, 6, 4), new T.MeshLambertMaterial({ color: '#3a2c20' })); cord.position.y = -3;
        const lampBody = new T.Mesh(new T.BoxGeometry(3.4, 4.4, 3.4), new T.MeshBasicMaterial({ color: '#ffd98a' })); lampBody.position.y = -8;
        const lampRoof = new T.Mesh(new T.ConeGeometry(3.3, 2.2, 4), new T.MeshLambertMaterial({ color: '#c8452f' })); lampRoof.position.y = -5; lampRoof.rotation.y = Math.PI / 4;
        lamp.add(cord, lampBody, lampRoof);
        const strap = new T.Mesh(new T.TorusGeometry(6.6, .7, 5, 14), new T.MeshLambertMaterial({ color: '#c8452f' })); strap.rotation.y = Math.PI / 2; strap.position.set(-1, 0, 0); strap.scale.set(1, .95, 1);
        head.add(rodPole, lamp, strap); neck.add(head); g.add(neck);
        const tail = new T.Mesh(new T.ConeGeometry(4.4, 15, 6), skin); tail.rotation.z = Math.PI / 2 + .2; tail.position.set(-42, -9, 0); g.add(tail);
        let stride = 0, gait = 0, blinkAt = 3;
        g.userData.walk = (dt, time, speed, step) => {
          stride += (clamp(speed / 12, 0, 1) - stride) * Math.min(1, dt * 1.5);
          const before = gait; gait += dt * (.55 + stride * .75) * (stride > .04 ? 1 : 0);
          legs.forEach((leg, i) => {
            const ph = gait + (i === 0 || i === 3 ? 0 : Math.PI);
            leg.rotation.z = Math.sin(ph) * .2 * stride;
            leg.position.y = leg.userData.home + Math.max(0, Math.cos(ph)) * 4.4 * stride;
            if (step && stride > .2 && Math.floor((ph + Math.PI / 2) / turn) > Math.floor((ph - (gait - before) + Math.PI / 2) / turn)) step(leg.position.x, leg.position.z);
          });
          neck.rotation.z = Math.sin(time * .45) * .045 + Math.sin(gait * 2) * .035 * stride;
          head.rotation.y = Math.sin(time * .23) * .22;
          head.rotation.z = Math.sin(time * .6 + 1) * .05;
          lamp.rotation.z = Math.sin(time * 1.3) * .22 + Math.sin(gait * 2 + 1) * .2 * stride; lamp.rotation.x = Math.sin(time * 1.7) * .12;
          tail.rotation.y = Math.sin(time * .7) * .25;
          if (time > blinkAt) blinkAt = time + 2.5 + randomAt(time, 3) * 5;
          const shut = clamp(1 - Math.abs(blinkAt - time - .12) / .12, 0, 1);
          lids.forEach((lid, i) => { lid.rotation.z = -.9 + shut * .9; });
          return Math.sin(gait) * .016 * stride;
        };
      }
      const wood = lam('#b9793f'), dark = lam('#5b3a25'), cream = lam('#f1e2bd'), red = lam('#c8452f'), teal = lam('#2f8f8a'), gold = lam('#e8b23a'), glow = lit('#ffd98a'), ember = lit('#ff8a3a');
      // The deck, on posts driven into the shell.
      put(new T.CylinderGeometry(25, 23, 1.6, 20), wood, 0, 8, 0);
      for (let k = 0; k < 8; k++) { const a = k / 8 * turn; put(new T.CylinderGeometry(.9, .9, 8, 6), dark, Math.cos(a) * 16, 4, Math.sin(a) * 14); }
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * turn, x = Math.cos(a) * 24, z = Math.sin(a) * 24;
        put(new T.CylinderGeometry(.45, .45, 4.4, 5), dark, x, 11, z);
        if (k % 2) put(new T.SphereGeometry(1.6, 8, 6), k % 4 === 1 ? glow : ember, x, 14.2, z);
      }
      put(new T.TorusGeometry(24, .4, 5, 32), dark, 0, 12.8, 0, Math.PI / 2);
      // The dining room: round, cream walls, lit windows, a door, a striped awning all the way round.
      put(new T.CylinderGeometry(14, 15, 11, 16), cream, -2, 14.3, 0);
      for (let k = 0; k < 8; k++) { const a = k / 8 * turn + .2; put(new T.BoxGeometry(3.2, k ? 4.4 : 7, .8), k ? glow : dark, -2 + Math.cos(a) * 14.6, k ? 15 : 12.4, Math.sin(a) * 14.6, 0, -a + Math.PI / 2); }
      skirt(15, 21.5, 4.6, 20, '#e8792f', '#fff3d8', -2, 20.2, 0);
      put(new T.ConeGeometry(16.5, 8, 16), red, -2, 26.4, 0);
      // The upper room and its own little roof.
      put(new T.CylinderGeometry(7.5, 8, 7, 12), cream, -2, 31, 0);
      for (let k = 0; k < 4; k++) { const a = k / 4 * turn + .6; put(new T.BoxGeometry(2.4, 3, .7), glow, -2 + Math.cos(a) * 7.8, 31.4, Math.sin(a) * 7.8, 0, -a + Math.PI / 2); }
      skirt(8, 12, 3, 12, '#2f8f8a', '#fff3d8', -2, 35.4, 0);
      put(new T.ConeGeometry(9.5, 7, 12), teal, -2, 40.2, 0);
      // A brass kettle on the peak.
      put(new T.SphereGeometry(3.4, 10, 8), gold, -2, 45.6, 0).scale.set(1, .85, 1);
      put(new T.CylinderGeometry(.5, .9, 5, 6), gold, 2.2, 46.4, 0, 0, 0, -.9);
      put(new T.TorusGeometry(2.4, .35, 5, 12, Math.PI), gold, -2, 47.6, 0);
      put(new T.SphereGeometry(.8, 6, 5), red, -2, 48.6, 0);
      // Stove pipe, sign, mast and flags.
      put(new T.CylinderGeometry(1.5, 1.9, 13, 8), dark, -13, 26, -7, 0, 0, .16);
      put(new T.SphereGeometry(1.5, 8, 6), ember, -14.1, 33, -7);
      put(new T.CylinderGeometry(.6, .6, 14, 6), dark, 19, 15, 0);
      put(new T.CylinderGeometry(5.4, 5.4, .8, 18), gold, 19, 24, 0, 0, 0, Math.PI / 2);
      put(new T.CylinderGeometry(4, 4, 1, 18), red, 19.1, 24, 0, 0, 0, Math.PI / 2);
      put(new T.SphereGeometry(1.6, 8, 6), cream, 19.8, 24, 0).scale.set(.5, 1.3, 1.9);
      put(new T.CylinderGeometry(.6, .9, 46, 6), dark, -19, 31, 9);
      const hues = ['#e8792f', '#fff3d8', '#2f8f8a', '#e8b23a', '#c8452f', '#fff3d8', '#2f8f8a'];
      hues.forEach((hue, k) => {
        const t = (k + .5) / hues.length, x = -19 + t * 17, y = 53 - t * 5 - Math.sin(t * Math.PI) * 3, z = 9 - t * 9, flag = new T.BufferGeometry();
        flag.setAttribute('position', new T.Float32BufferAttribute([x - 1.1, y, z + .6, x + 1.1, y, z - .6, x, y - 3.4, z], 3));
        flag.computeVertexNormals();
        g.add(new T.Mesh(flag, new T.MeshLambertMaterial({ color: hue, side: T.DoubleSide })));
      });
      const pennant = new T.BufferGeometry();
      pennant.setAttribute('position', new T.Float32BufferAttribute([-19, 54, 9, -19, 50.5, 9, -30, 52.5, 10], 3));
      pennant.computeVertexNormals();
      g.add(new T.Mesh(pennant, new T.MeshLambertMaterial({ color: '#c8452f', side: T.DoubleSide })));
      // Stores on deck and a plank to come alongside.
      for (const [x, z, r] of [[12, 16, 2.4], [15, 12, 2], [-16, -15, 2.6], [8, -19, 2.2]]) put(new T.CylinderGeometry(r, r * .9, r * 2.2, 10), dark, x, 9 + r * 1.1, z);
      for (const [x, z] of [[-12, 17], [-15, 13], [17, -9]]) put(new T.BoxGeometry(4, 3.4, 4), wood, x, 10.5, z, 0, x * .3);
      put(new T.BoxGeometry(8, .6, 13), wood, 4, 7.4, 30);
      put(new T.CylinderGeometry(.5, .5, 9, 5), dark, 7.5, 4, 35);
      put(new T.SphereGeometry(1.3, 8, 6), glow, 7.5, 9.4, 35);
      return g;
    }
    // A chief carries what was left in it by everyone who tried: broken harpoons standing out of its back, each with a rag.
    // They cut the surface before the animal is seen, and they are how a chief is told from its kin.
    const chiefKit = { shaft: new T.CylinderGeometry(.0045, .0045, 1, 5).translate(0, .5, 0), rag: new T.PlaneGeometry(.085, .04, 3, 1).translate(.0425, 0, 0), tip: new T.ConeGeometry(.012, .04, 4).translate(0, 1.02, 0),
      wood: new T.MeshLambertMaterial({ color: '#d8c9a4', emissive: '#5a4c30' }), iron: new T.MeshLambertMaterial({ color: '#30343a' }),
      rags: { grey: '#c9d2d6', even: '#f4ecd4', amber: '#f2b03a', red: '#ee4a34' } };
    function dressChief(item, entity) {
      const crest = new T.Group(), seed = Math.abs(Math.round((entity.baseX ?? entity.x) * 7 + (entity.baseY ?? entity.y) * 13)) % 9973;
      const cloth = new T.MeshLambertMaterial({ color: chiefKit.rags[entity.threat] || chiefKit.rags.red, side: T.DoubleSide });
      cloth.emissive = cloth.color.clone().multiplyScalar(.45);
      const flat = /crab|turtle|ray|star|clam|urchin/.test(item.plan || ''), count = 3 + seed % 3;
      crest.userData.rags = []; crest.userData.cloth = cloth;
      for (let k = 0; k < count; k++) {
        const r1 = randomAt(seed + k * 3.1, k + 1.7), r2 = randomAt(k * 5.3 + 2, seed * .37), tall = .11 + r1 * .1;
        const spear = new T.Group();
        spear.position.set(flat ? (r1 - .5) * .34 : -.26 + k / Math.max(1, count - 1) * .44, flat ? .03 : .05, (r2 - .5) * (flat ? .3 : .06));
        spear.rotation.set((r2 - .5) * .7, r1 * 6.283, (r1 - .5) * .8);
        const shaft = new T.Mesh(chiefKit.shaft, chiefKit.wood); shaft.scale.y = tall;
        const rag = new T.Mesh(chiefKit.rag, cloth); rag.position.y = tall * .93;
        spear.add(shaft, rag);
        if (k % 2) { const tip = new T.Mesh(chiefKit.tip, chiefKit.iron); tip.scale.y = tall; tip.scale.x = tip.scale.z = 1; spear.add(tip); }
        crest.add(spear); crest.userData.rags.push(rag);
      }
      item.group.add(crest); item.crest = crest;
    }
    const pools = globalThis.HushRenderPools.create();
    const swimmers = new Map();
    function releaseSwimmer(id, item, keep) {
      scene.remove(item.group);
      if (keep && !item.crest) pools.swimmers.release(item.entity, item, time);
      else item.model.dispose();
      swimmers.delete(id);
    }
    function sameRig(item, entity) {
      return item.entity === entity && item.species === entity.species &&
        item.shiny === Boolean(entity.shiny) && item.strain === entity.strain;
    }
    function swimmerFor(entity) {
      let item = swimmers.get(entity.id);
      if (item && sameRig(item, entity)) return item;
      if (item) releaseSwimmer(entity.id, item, false);
      const cached = pools.swimmers.take(entity);
      const compatible = cached && sameRig(cached, entity) && !entity.chief;
      if (cached && !compatible) cached.model.dispose();
      const model = compatible ? cached.model : bodyOf(entity);
      if (!model) return null;
      scene.add(model.group);
      item = { entity, strain: entity.strain, model, group: model.group, mesh: model.mesh, species: entity.species, habit: habitOf(entity.species), plan: model.plan, stir: 0, puff: 0, depth: 99,
        shiny: Boolean(entity.shiny), bank: 0, nose: 0, y: null };
      swimmers.set(entity.id, item);
      if (entity.chief) dressChief(item, entity);
      return item;
    }

    const koiGeometry = (() => {
      const body = new T.SphereGeometry(1, 10, 6);
      body.scale(1, .34, .42);
      const tail = new T.ConeGeometry(.42, .8, 4);
      tail.rotateZ(-Math.PI / 2);
      tail.scale(1, .2, 1);
      tail.translate(-1.25, 0, 0);
      const merged = new T.BufferGeometry();
      const a = body.toNonIndexed(), b = tail.toNonIndexed();
      const position = new Float32Array(a.attributes.position.count * 3 + b.attributes.position.count * 3);
      position.set(a.attributes.position.array, 0);
      position.set(b.attributes.position.array, a.attributes.position.count * 3);
      merged.setAttribute('position', new T.BufferAttribute(position, 3));
      merged.computeVertexNormals();
      return merged;
    })();
    reefFish.geometry = koiGeometry;
    scene.add(reefFish);
    const koiColors = ['#f07a2a', '#f5933a', '#fff1e2', '#e5552a'].map(color => aquatic(new T.MeshLambertMaterial({ color })));
    const schools = new Map();
    const shoalTints = new Map();
    function releaseSchool(id, group) {
      scene.remove(group);
      pools.schools.release(group.userData.owner, group, time);
      schools.delete(id);
    }
    function schoolFor(entity) {
      let group = schools.get(entity.id);
      if (group && group.userData.owner === entity && group.userData.species === entity.species) return group;
      if (group) releaseSchool(entity.id, group);
      group = pools.schools.take(entity);
      if (group && group.userData.species !== entity.species) { pools.schools.dispose(group); group = null; }
      if (group) {
        const data = group.userData;
        data.x = data.y = data.tellAt = undefined;
        for (const fish of data.fish) {
          fish.group.rotation.set(0, 0, 0, 'XYZ');
          fish.group.userData.hop = false;
        }
        scene.add(group);
        schools.set(entity.id, group);
        return group;
      }
      group = new T.Group();
      group.userData.owner = entity;
      group.userData.species = entity.species;
      const palette = speciesInfo()[entity.species]?.shoal;
      if (palette && !shoalTints.has(entity.species)) shoalTints.set(entity.species, palette.map(color => aquatic(new T.MeshLambertMaterial({ color }))));
      const tints = shoalTints.get(entity.species) || koiColors;
      group.userData.fish = [];
      for (let i = 0; i < 9; i++) {
        const model = menagerie.make({ species: entity.species, phase: i * 1.37 + (entity.phase || 0) }, lifeOf(entity.species), palettes[entity.species]);
        group.userData.fish.push(model);
        group.add(model.group);
      }
      scene.add(group);
      schools.set(entity.id, group);
      return group;
    }
    const raiders = new Map();

    // Every frame is repainted: each spot takes the colour of the calmest patch beside it (a Kuwahara filter), which lays the
    // picture down in flat loaded strokes; the stroke direction wanders across the canvas, and a little impasto grain sits on top.
    const easel = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 4 });
    // The frame keeps smaller copies of itself, so a broad brush can load itself from a coarser one and lay a clean flat stroke.
    easel.texture.generateMipmaps = true; easel.texture.minFilter = T.LinearMipmapLinearFilter;
    easel.depthTexture = new T.DepthTexture(2, 2);
    // Two looks. 'glade' (the default): the scene at full size, what stands above the water kept crisp, what lies under it
    // painted the looser the deeper it is, focus falling away from the boat, creases shaded, edges caught by light, a soft
    // bloom. 'old': the first look, one heavy brush over everything. F2 or ?look=old switches, to compare.
    // Three looks. 'fine' (the default) is the first painting, stroke for stroke and colour for colour, with a finer brush on what
    // stands above the water, so small things keep their detail. 'old' is the first look untouched. 'glade' is the sharp experiment.
    let look = (() => { try { const want = new URLSearchParams(globalThis.location?.search || '').get('look'); return want === 'old' || want === 'glade' ? want : 'fine'; } catch (error) { return 'fine'; } })();
    const bloomA = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false }), bloomB = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false });
    const softA = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false }), softB = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false });
    let rushNow = 0, rushAt = 0;
    const rushA = new T.Vector3(), rushB = new T.Vector3();
    const paintUniforms = { uSmear: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] }, uSmearB: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] }, uSmearR: { value: new T.Vector3() }, uRush: { value: new T.Vector2() }, uSunAmt: { value: 1 }, tDepth: { value: easel.depthTexture }, tBloom: { value: bloomA.texture }, tSoft: { value: softA.texture }, uPixel: { value: new T.Vector2() }, uInvProj: { value: new T.Matrix4() }, uCamWorld: { value: new T.Matrix4() },
      uNearFar: { value: new T.Vector2(20, 4000) }, uFocus: { value: 400 }, uBloom: { value: .55 }, tScene: { value: easel.texture }, uTexel: { value: new T.Vector2() }, uHue: { value: new T.Vector3(.1, .5, .55) },
        uAspect: { value: 1 }, uTime: shared.uTime, uDread: { value: 0 }, uFog: { value: new T.Vector3(1, 1, 1) }, uFogAmt: { value: 0 }, uTitleHaze: { value: 0 }, uSky: { value: new T.Vector3(1, 1, 1) }, uMood: { value: new T.Vector3(1, 1, 1) }, uNight: { value: 0 }, uSpan: { value: 1.2 }, uDrift: { value: new T.Vector2() }, uPale: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new T.Vector3(1, 1, 1) }, uAbyss: { value: 0 }, uPoolAt: { value: new T.Vector2(.5, .5) } };
    const paintVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy,0.,1.); }';
    const paintShader = (filter) => `uniform sampler2D tScene, tDepth, tBloom, tSoft; uniform vec2 uPixel, uNearFar; uniform mat4 uInvProj, uCamWorld; uniform float uFocus, uBloom; uniform vec2 uTexel; uniform vec3 uHue; uniform vec3 uFog; uniform float uFogAmt; uniform float uTitleHaze; uniform float uAspect, uTime, uDread, uPale, uFlash; uniform vec3 uTint; uniform vec3 uSky; uniform vec3 uMood; uniform float uNight, uSpan; uniform float uAbyss; uniform vec2 uPoolAt; uniform vec2 uDrift; uniform vec2 uRush; uniform float uSunAmt; uniform vec4 uSmear[3]; uniform vec4 uSmearB[3]; uniform vec3 uSmearR;
        varying vec2 vUv;
        ${noiseGLSL}
        float linZ(float d) { return uNearFar.x*uNearFar.y/(uNearFar.y - d*(uNearFar.y-uNearFar.x)); }
        vec3 worldAt(vec2 uv, float d) { vec4 v = uInvProj*vec4(uv*2.-1., d*2.-1., 1.); v /= v.w; return (uCamWorld*v).xyz; }
        void main() {
          vec2 canvasAt = vUv*vec2(uAspect,1.);
          ${filter}
          // Speed: past a certain pace the sea streaks by along the way the boat is going, as in a panned photograph of riders;
          // the boat, in the middle of the frame, stays sharp.
          { float rush = length(uRush);
            if(rush > .0008) {
              float edge = smoothstep(.22,.62,length((vUv-vec2(.5,.52))*vec2(1.,1.25)));
              float jit = hash21(gl_FragCoord.xy + uTime*61.);
              vec3 acc = vec3(0.);
              for(int k = 0; k < 9; k++) acc += texture2D(tScene, vUv + uRush*edge*((float(k)+jit)/9.-.5)).rgb;
              color = mix(color, acc/9., min(1., rush*34.)*mix(.25,1.,edge));
            }
          }
          // An animal that bolts trails a streak: not a stiff smear round it, but its own colour drawn back along the
          // path it has just swum (head, where it was a moment ago, where it was before that), as loose brushed strands
          // that taper and break up toward the end. The body itself stays sharp.
          for(int i = 0; i < 3; i++) {
            float amt = uSmearR[i];
            if(amt > .003) {
              vec2 asp = vec2(uAspect, 1.);
              vec2 A = uSmear[i].xy*asp, B = uSmear[i].zw*asp, C = uSmearB[i].xy*asp, p = vUv*asp;
              float wide = uSmearB[i].z;
              vec2 ab = B - A, bc = C - B;
              float la = max(length(ab), 1e-5), lb = max(length(bc), 1e-5);
              float ta = clamp(dot(p - A, ab)/(la*la), 0., 1.), tb = clamp(dot(p - B, bc)/(lb*lb), 0., 1.);
              float da = length(p - (A + ab*ta)), db = length(p - (B + bc*tb));
              bool first = da < db;
              float d = first ? da : db;
              float t = first ? ta*la/(la + lb) : (la + tb*lb)/(la + lb);        // 0 at the head, 1 at the end of the trail
              vec2 dir = first ? -ab/la : -bc/lb;                                // toward the head
              vec2 side = vec2(-dir.y, dir.x);
              float across = dot(p - (first ? A : B), side)/max(wide, 1e-5);
              vec2 sq = vec2(across*9. + float(i)*7.3, t*2.2 - uTime*.9), sqi = floor(sq), sqf = fract(sq); sqf = sqf*sqf*(3. - 2.*sqf); float strand = .55 + .45*mix(mix(hash21(sqi), hash21(sqi + vec2(1., 0.)), sqf.x), mix(hash21(sqi + vec2(0., 1.)), hash21(sqi + vec2(1., 1.)), sqf.x), sqf.y);   // bristles: some strands run long, some stop short
              float w = wide*(1. - .7*t)*(.75 + .5*strand);
              float edge = 1. - smoothstep(w*.45, w, d);
              float along = smoothstep(.06, .24, t)*pow(1. - t, .8)*step(t, .15 + strand*.85);
              float k = edge*along*amt*(1. - smoothstep(.09, .15, length(p - A)));   // never further than a hand's width from the animal
              if(k > .01) {
                float reach = (la + lb)*(.35 + .5*strand)*t;
                float jit = hash21(gl_FragCoord.xy + uTime*37. + float(i)*9.);
                vec3 acc = vec3(0.);
                for(int s = 0; s < 8; s++) acc += texture2D(tScene, vUv + dir/asp*reach*((float(s) + jit)/8.)).rgb;
                acc /= 8.;
                color = mix(color, mix(acc, acc*1.08 + .03, strand), k*.85);
                // and a few pale bristle lines of broken water, so the dash reads even where fish and sea share a colour
                color = mix(color, vec3(.86,.96,.93), k*smoothstep(.74,.96,strand)*.62);
              }
            }
          }
          // Pull every colour a little toward the water's own hue, so the frame reads as shades of one colour.
          float value = dot(color,vec3(.25,.60,.15));
          float warm = smoothstep(.0,.10,color.r-max(color.g,color.b)*.9);
          color = mix(color,uHue*(value/max(.001,dot(uHue,vec3(.25,.60,.15)))),.16*(1.-smoothstep(.55,.95,value))*(1.-warm));
          color = mix(vec3(value),color,1.14);
          // Bristle grain along the stroke, and the tooth of the canvas.
          vec2 along = turn*canvasAt*vec2(46.,330.);
          float bristle = vnoise(along)*.6 + vnoise(along*2.3)*.4;
          color *= 1. - grain*.045 + bristle*.09*grain;
          color *= 1. - grain*.015 + hash21(floor(gl_FragCoord.xy/1.5))*.03*grain;
          // The edges of the frame fall away into the dark: you only ever see the water around you.
          float rim = smoothstep(.42,1.02,length((vUv-.5)*vec2(1.18,1.32)));
          // A fight is graded like a battle painting: sea and sky go to dark slate, and what is red, gold or burning keeps all its colour.
          { float lumD = dot(color,vec3(.25,.60,.15)), top = max(color.r,max(color.g,color.b)), low = min(color.r,min(color.g,color.b));
            float keep = clamp(smoothstep(.02,.14,color.r-color.b)*smoothstep(-.12,.02,color.r-color.g)*smoothstep(.14,.40,top-low)*1.3, 0., 1.);
            vec3 slate = vec3(lumD)*vec3(.60,.64,.82)*mix(.62,1.,smoothstep(0.,.6,lumD));
            color = mix(color, mix(slate, color*vec3(1.16,1.04,.96), keep), uDread*.62);
          }
          color.r += uDread*uDread*.035*(.5+.5*sin(uTime*1.3));
          // Cloud shadow drifts over the sea: big soft shapes that give the water scale, with sun between them.
          {
            vec3 eye0 = worldAt(vUv,0.), eye1 = worldAt(vUv,1.); vec2 under = mix(eye0, eye1, eye0.y/max(1e-3, eye0.y-eye1.y)).xz/780.;
            vec2 sea = (under + uDrift)*mix(1.,1.9,sun);
            float cloud = smoothstep(mix(.50,.56,sun),mix(.80,.72,sun), vnoise(sea*1.1)+vnoise(sea*2.6+7.)*.42);
            // In the fine look the sun falls in pools: warm where it lands, cool and deeper in the shade between.
            color *= mix(mix(vec3(1.035),vec3(1.32,1.23,1.05),sun*uSunAmt), mix(vec3(.865),vec3(.80,.87,.98),sun), cloud*(1.-uNight*.7));
          }
          // Drama: in the fine look the darks go deeper and the lights lighter, so sun and shade pull apart.
          if(sun > .5) { vec3 c1 = clamp(color,0.,1.); color = mix(color, c1*c1*(3.-2.*c1), .42); }
          color = pow(max(color, vec3(0.)), vec3(1.) / max(uTint, vec3(.5)));
          { float low = dot(color,vec3(.25,.60,.15)), shade = (1.-smoothstep(.08,.52,low))*(1.-uNight); color = mix(color, color*vec3(.90,.87,1.20)+vec3(.008,.0,.026), shade*.75); }
          // The hour: gold before dusk, rose at dawn, and at night a blue dark with the lantern's pool round the boat.
          color *= uSky*uMood;
          {
            float glow = smoothstep(.62,1.05,max(color.r,max(color.g,color.b)));
            vec3 dark = mix(color*vec3(.40,.52,.90)*.66, color, glow);
            vec2 q = (vUv-vec2(.5,.52))*vec2(uAspect,1.25);
            float pool = exp(-dot(q,q)*13.);
            dark = mix(dark, color*vec3(1.10,.96,.74), pool*.8);
            color = mix(color, dark, uNight);
            // The unlit sea: nothing is left but what gives its own light, and a small warm ring under the lantern.
            if(uAbyss > 0.) { vec2 a = (vUv-uPoolAt)*vec2(uAspect,1.25); float lamp = exp(-dot(a,a)*20.); vec3 black = color*vec3(.23,.33,.52) + vec3(.0012,.0035,.009) + color*vec3(.70,.50,.30)*lamp; color = mix(color, black, uAbyss); }
          }   // a boosted deep blue can dip under zero; a negative base is not a colour
          // The white sea: everything goes to paper and fog except what is red, so the gate is the only colour left.
          float redness = clamp((color.r-max(color.g,color.b))*3.2,0.,1.), lum = dot(color,vec3(.3,.55,.15));
          color = mix(color,mix(mix(vec3(.50,.55,.60),vec3(.97,.97,.96),smoothstep(.02,.5,lum)),vec3(.88,.17,.09)*(.5+lum*1.5),redness),uPale*.9);
          color = mix(color,vec3(.96,.97,1.),uFlash*.55);
          { float fl = dot(color,vec3(.25,.60,.15)); float lit = max(smoothstep(.0,.16,color.r-color.b), smoothstep(.62,1.,max(color.r,max(color.g,color.b)))); vec3 far0 = worldAt(vUv,0.), far1 = worldAt(vUv,1.); vec2 bw = (mix(far0, far1, far0.y/max(1e-3, far0.y-far1.y)).xz/780. + uDrift*2.2)*vec2(1.5,3.2); float bank = smoothstep(.55,1.05, vnoise(bw)+vnoise(bw*2.3+3.)*.45); color = mix(color, uFog*(.42+fl*1.05), min(.8, uFogAmt*(.34+bank*1.15))*(1.-lit)); color += color*lit*uFogAmt*.25; }
          if (uTitleHaze > 0.) { float far = length(worldAt(vUv, texture2D(tDepth, vUv).r) - uCamWorld[3].xyz); float bank = vnoise(vUv*vec2(3.,9.) + vec2(uTime*.02, 0.)); float m = uTitleHaze * smoothstep(620., 1350., far + bank*130.); color = mix(color, vec3(.44,.62,.60), min(.62, m)); }
          color = mix(color,uHue*.05,min(1.,rim*(.46+uDread*.75)));
          // Highlights roll off toward white instead of clipping, each channel keeping its hue a little longer.
          if(roll > .5) { vec3 over = max(color - .78, 0.); color = min(color, vec3(.78)) + over/(1.+over*1.9); }
          else if(sun > .5) { vec3 over = max(color - .86, 0.); color = min(color, vec3(.86)) + over/(1.+over*2.6); }
          gl_FragColor = vec4(color,1.);
          #include <colorspace_fragment>
        }`;
    const OLD_FILTER = `float grain = 1., roll = 0., sun = 0.;
          float lean = (vnoise(canvasAt*5.5)+vnoise(canvasAt*13.+4.)*.5)*4.2;
          mat2 turn = mat2(cos(lean),-sin(lean),sin(lean),cos(lean));
          vec3 m0 = vec3(0.), m1 = vec3(0.), m2 = vec3(0.), m3 = vec3(0.);
          vec3 s0 = vec3(0.), s1 = vec3(0.), s2 = vec3(0.), s3 = vec3(0.);
          for(int j = 0; j <= 3; j++) for(int i = 0; i <= 3; i++) {
            vec2 o = vec2(float(i)*1.8,float(j)*1.0);
            vec3 c = clamp(texture2D(tScene,vUv+turn*vec2(-o.x,-o.y)*uTexel).rgb,0.,12.); m0 += c; s0 += c*c;
            c = clamp(texture2D(tScene,vUv+turn*vec2(o.x,-o.y)*uTexel).rgb,0.,12.); m1 += c; s1 += c*c;
            c = clamp(texture2D(tScene,vUv+turn*vec2(-o.x,o.y)*uTexel).rgb,0.,12.); m2 += c; s2 += c*c;
            c = clamp(texture2D(tScene,vUv+turn*o*uTexel).rgb,0.,12.); m3 += c; s3 += c*c;
          }
          m0 /= 16.; m1 /= 16.; m2 /= 16.; m3 /= 16.;
          float v0 = dot(abs(s0/16.-m0*m0),vec3(1.)), v1 = dot(abs(s1/16.-m1*m1),vec3(1.));
          float v2 = dot(abs(s2/16.-m2*m2),vec3(1.)), v3 = dot(abs(s3/16.-m3*m3),vec3(1.));
          vec3 color = m0; float least = v0;
          if(v1 < least) { least = v1; color = m1; }
          if(v2 < least) { least = v2; color = m2; }
          if(v3 < least) { color = m3; }
`;
    const FINE_FILTER = `float grain = 1., roll = 0., sun = 1.;
          float d0 = texture2D(tDepth, vUv).r;
          vec3 W = worldAt(vUv, d0);
          float above = smoothstep(-.5, .6, W.y);
          // Two brushes. The sea and its bed are laid in with a broad one, nearly the first look's, loaded from a coarser copy of
          // the frame so each stroke is one flat colour with a hard edge. What stands in the air (the boat, the Lamplighter, ships,
          // land) and what swims close under the surface is drawn with a small one, so nothing modelled is lost.
          // Only the very rim of the frame falls out of focus, and gently.
          float rimAt = min(min(vUv.y,1.-vUv.y), min(vUv.x,1.-vUv.x)*1.5);
          float blur = 1.-smoothstep(0.,.11,rimAt);
          float r = mix(mix(1.10, 1.85, smoothstep(5., 34., -W.y)), .50, above)*mix(1., 1.2, blur);
          float lod = log2(max(1., r*1.45));
          // Under water the strokes lie on the sea, so they travel with it and do not slide over it as the boat sails; on the boat they lie on the canvas.
          float lean = mix((vnoise(W.xz*.012)+vnoise(W.xz*.031+4.)*.5)*4.2, (vnoise(canvasAt*5.5)+vnoise(canvasAt*13.+4.)*.5)*4.2, above);
          // Strokes follow the forms: along the contour where the picture has a shape, with the slow current where it has none.
          {
            vec2 reach = uTexel*7.; vec3 lum = vec3(.3,.6,.1);
            float gx = dot(textureLod(tScene,vUv+vec2(reach.x,0.),3.).rgb - textureLod(tScene,vUv-vec2(reach.x,0.),3.).rgb, lum);
            float gy = dot(textureLod(tScene,vUv+vec2(0.,reach.y),3.).rgb - textureLod(tScene,vUv-vec2(0.,reach.y),3.).rgb, lum);
            float flow = above > .5 ? lean : vnoise(W.xz*.004+11.)*2.4 - .6 + (vnoise(W.xz*.02)-.5)*.7;
            float form = atan(-gx, -gy), turnBy = form - flow; turnBy -= 3.14159265*floor(turnBy/3.14159265+.5);
            lean = flow + turnBy*smoothstep(.025,.16,length(vec2(gx,gy)));
          }
          mat2 turn = mat2(cos(lean),-sin(lean),sin(lean),cos(lean));
          vec3 m0 = vec3(0.), m1 = vec3(0.), m2 = vec3(0.), m3 = vec3(0.);
          vec3 s0 = vec3(0.), s1 = vec3(0.), s2 = vec3(0.), s3 = vec3(0.);
          for(int j = 0; j <= 3; j++) for(int i = 0; i <= 3; i++) {
            vec2 o = vec2(float(i)*1.8,float(j)*1.0)*r;
            vec3 c = clamp(textureLod(tScene,vUv+turn*vec2(-o.x,-o.y)*uTexel,lod).rgb,0.,12.); m0 += c; s0 += c*c;
            c = clamp(textureLod(tScene,vUv+turn*vec2(o.x,-o.y)*uTexel,lod).rgb,0.,12.); m1 += c; s1 += c*c;
            c = clamp(textureLod(tScene,vUv+turn*vec2(-o.x,o.y)*uTexel,lod).rgb,0.,12.); m2 += c; s2 += c*c;
            c = clamp(textureLod(tScene,vUv+turn*o*uTexel,lod).rgb,0.,12.); m3 += c; s3 += c*c;
          }
          m0 /= 16.; m1 /= 16.; m2 /= 16.; m3 /= 16.;
          float v0 = dot(abs(s0/16.-m0*m0),vec3(1.)), v1 = dot(abs(s1/16.-m1*m1),vec3(1.));
          float v2 = dot(abs(s2/16.-m2*m2),vec3(1.)), v3 = dot(abs(s3/16.-m3*m3),vec3(1.));
          // The calmest patch wins outright, so a stroke has a hard edge; only a dead heat is shared (that is what flickered).
          float least = min(min(v0,v1),min(v2,v3)) + 1e-7;
          // Where nothing has an edge (open deep water) a hard pick only cuts the soft swell into square blocks, so there the four
          // patches are shared out gently; a real edge anywhere under the brush brings the hard pick back.
          float hard = mix(5., 20., smoothstep(.00015, .0010, max(max(v0,v1),max(v2,v3))));
          float w0 = pow(least/(v0+1e-7),hard), w1 = pow(least/(v1+1e-7),hard), w2 = pow(least/(v2+1e-7),hard), w3 = pow(least/(v3+1e-7),hard);
          vec3 color = (m0*w0+m1*w1+m2*w2+m3*w3)/(w0+w1+w2+w3);
          // In focus, what the brush flattened is put back as fine drawing: plank lines, scales, a face, the edge of a leaf.
          vec3 sharp = clamp(textureLod(tScene,vUv,0.).rgb,0.,12.), soft = (m0+m1+m2+m3)*.25;
          // Under water only what swims near the surface gets its drawing back; the bed stays paint.
          float fineAt = max(above, (1.-smoothstep(1.5,9.,-W.y))*.7);
          color = max(color + (sharp-soft)*mix(.06,.52,fineAt)*(1.-blur*.6), vec3(0.));
          // A glint or a fleck of foam is never painted away.
          color = mix(color, sharp, smoothstep(.10,.38,dot(sharp-color,vec3(.3,.6,.1)))*.7*(1.-blur*.6));
          // Out of focus the paint goes soft, as through a lens: far water at the top of the frame, the nearest at the bottom.
          color = mix(color, clamp(texture2D(tSoft,vUv).rgb,0.,12.), blur*.33);
          { vec3 calm = clamp(texture2D(tSoft,vUv).rgb,0.,12.); color = mix(color, calm, .34*(1.-smoothstep(.03,.13,distance(color,calm)))); }
          // Shine: what is brightest glows, and out of focus it swells.
          color += texture2D(tBloom,vUv).rgb*uBloom*(.34+.36*blur);
`;
    const GLADE_FILTER = `float grain = .4, roll = 1., sun = 0.;
          float d0 = texture2D(tDepth, vUv).r, z = linZ(d0);
          vec3 W = worldAt(vUv, d0);
          float above = smoothstep(-3., 1., W.y), under = clamp(-W.y/70., 0., 1.);
          float coc = (z-uFocus)/uFocus;
          float soft = clamp(smoothstep(.16,.62,coc)*.85 + smoothstep(.10,.42,-coc), 0., 1.);
          // The brush: next to nothing on what stands in the air and in focus, wider with depth under the surface and out of focus.
          float r = mix(mix(.42, 1.55, sqrt(under)), 2.2, soft);
          float lean = (vnoise(W.xz*.021)+vnoise(W.xz*.052+4.)*.5)*4.2;
          mat2 turn = mat2(cos(lean),-sin(lean),sin(lean),cos(lean));
          vec3 m0 = vec3(0.), m1 = vec3(0.), m2 = vec3(0.), m3 = vec3(0.);
          vec3 s0 = vec3(0.), s1 = vec3(0.), s2 = vec3(0.), s3 = vec3(0.);
          for(int j = 0; j <= 2; j++) for(int i = 0; i <= 2; i++) {
            vec2 o = vec2(float(i)*1.5,float(j)*1.0)*r;
            vec3 c = clamp(texture2D(tScene,vUv+turn*vec2(-o.x,-o.y)*uPixel).rgb,0.,12.); m0 += c; s0 += c*c;
            c = clamp(texture2D(tScene,vUv+turn*vec2(o.x,-o.y)*uPixel).rgb,0.,12.); m1 += c; s1 += c*c;
            c = clamp(texture2D(tScene,vUv+turn*vec2(-o.x,o.y)*uPixel).rgb,0.,12.); m2 += c; s2 += c*c;
            c = clamp(texture2D(tScene,vUv+turn*o*uPixel).rgb,0.,12.); m3 += c; s3 += c*c;
          }
          m0 /= 9.; m1 /= 9.; m2 /= 9.; m3 /= 9.;
          float v0 = dot(abs(s0/9.-m0*m0),vec3(1.)), v1 = dot(abs(s1/9.-m1*m1),vec3(1.));
          float v2 = dot(abs(s2/9.-m2*m2),vec3(1.)), v3 = dot(abs(s3/9.-m3*m3),vec3(1.));
          // The calmest patch wins, but by weight, not by a hard pick: a hard pick is what flickers.
          v0 *= v0; v1 *= v1; v2 *= v2; v3 *= v3;
          float w0 = 1./(1e-16+v0*v0*v0), w1 = 1./(1e-16+v1*v1*v1), w2 = 1./(1e-16+v2*v2*v2), w3 = 1./(1e-16+v3*v3*v3);
          vec3 color = (m0*w0+m1*w1+m2*w2+m3*w3)/(w0+w1+w2+w3);
          vec3 sharp = clamp(texture2D(tScene,vUv).rgb,0.,12.), blurred = (m0+m1+m2+m3)*.25;
          float crisp = above*(1.-soft);
          color = mix(color, sharp, crisp*.6);
          color += (sharp-blurred)*(.5*crisp + .12);
          // A glint or a fleck of foam is never painted away.
          color = mix(color, sharp, smoothstep(.10,.40,dot(sharp-color,vec3(.3,.6,.1)))*(.3+.5*above));
          color = max(color, vec3(0.));
          // Creases gather shade and outward edges catch the light, read from the shape of the depth around the spot.
          {
            vec2 reach = uPixel*clamp(9.*uFocus/z, 2., 22.);
            float cav = 0.;
            for(int k = 0; k < 4; k++) {
              float ang = float(k)*.7854+.4; vec2 dir = vec2(cos(ang),sin(ang))*reach;
              float za = linZ(texture2D(tDepth,vUv+dir).r), zb = linZ(texture2D(tDepth,vUv-dir).r), lim = z*.05+5.;
              if(abs(z-za) < lim && abs(z-zb) < lim) cav += 2.*z-za-zb;
            }
            cav /= 4.*(z*.010+1.1);
            color *= 1. - .46*clamp(cav,0.,1.);
            color += color*.2*clamp(-cav,0.,1.)*above;
          }
          color += texture2D(tBloom,vUv).rgb*uBloom;
`;
    const paint = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: paintUniforms, vertexShader: paintVertex, fragmentShader: paintShader(OLD_FILTER) });
    const glade = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: paintUniforms, vertexShader: paintVertex, fragmentShader: paintShader(GLADE_FILTER) });
    const fine = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: paintUniforms, vertexShader: paintVertex, fragmentShader: paintShader(FINE_FILTER) });
    const bloomMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: null }, uStep: { value: new T.Vector2() }, uCut: { value: 0 } }, vertexShader: paintVertex,
      fragmentShader: `uniform sampler2D tMap; uniform vec2 uStep; uniform float uCut; varying vec2 vUv;
        void main() {
          vec3 c;
          if(uCut > 0.) {
            c = (min(texture2D(tMap,vUv+uStep*vec2(-1.,-1.)).rgb,vec3(6.)) + min(texture2D(tMap,vUv+uStep*vec2(1.,-1.)).rgb,vec3(6.))
              + min(texture2D(tMap,vUv+uStep*vec2(-1.,1.)).rgb,vec3(6.)) + min(texture2D(tMap,vUv+uStep).rgb,vec3(6.)))*.25;
            if(uCut < 5.) c *= smoothstep(uCut, uCut+.6, max(c.r,max(c.g,c.b)));
          } else {
            c = texture2D(tMap,vUv).rgb*.227 + (texture2D(tMap,vUv+uStep*1.385).rgb + texture2D(tMap,vUv-uStep*1.385).rgb)*.316
              + (texture2D(tMap,vUv+uStep*3.231).rgb + texture2D(tMap,vUv-uStep*3.231).rgb)*.070;
          }
          gl_FragColor = vec4(max(c,vec3(0.)),1.);
        }` });
    const bloomScene = new T.Scene();
    { const quad = new T.Mesh(new T.PlaneGeometry(2, 2), bloomMat); quad.frustumCulled = false; bloomScene.add(quad); }
    const paintScene = new T.Scene();
    const paintCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const paintQuad = new T.Mesh(new T.PlaneGeometry(2, 2), paint);
    paintQuad.frustumCulled = false;
    paintScene.add(paintQuad);
    const hueNow = new T.Vector3(.1, .5, .55), hueGoal = new T.Vector3();

    let wornGold = false;
    let yardOn = false, yardView = 0, cheer = null;
    let time = 0, flat = false, hover = null, shake = 0, flashDark = 0;
    let lastWorld, lastVoyageTime, anchorX = 0, anchorZ = 0, rowPhase = 0, rowPower = 0;
    let wakeAt = 0, floatAt = 0, castFlight = null, harpoon = null, volley = [], volleyKey = null, haulSeen = 0, haulPop = 0, driftAt = 0, haulAt = 0;
    let lastAngle = 0, lean = 0, lastSpeed = 0, squat = 0;
    let heading = null, helm = 0, handlers = null;
    let hullPitch = 0, hullPitchV = 0, hullRoll = 0, hullRollV = 0, hullHeave = 0, hullHeaveV = 0, slapAt = 0, bowAt = 0;
    // The surface the hull rides: the same long swell the water is drawn with.
    const swellAt = (x, z) => Math.sin(x * .012 + z * .020 - time * .8) * .22
      + smooth(x * .030 + time * .30, z * .030 + time * .17) * .62 + smooth(x * .083 - time * .42, z * .083 + time * .26) * .30
      + shared.uStorm.value * (Math.sin(x * .021 - z * .013 - time * 1.7) * .75 + smooth(x * .05 - time * .9, z * .05 + time * .6) * .9);
    // Flecks of foam carried on a current.
    const STREAKS = 170;
    const streaks = Array.from({ length: STREAKS }, () => ({ life: 0, age: 0 }));
    let streakCursor = 0;
    const streakFade = new T.InstancedBufferAttribute(new Float32Array(STREAKS), 1);
    const streakGeometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    streakGeometry.setAttribute('aFade', streakFade);
    const streakMesh = new T.InstancedMesh(streakGeometry, new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `attribute float aFade; varying float vFade; varying vec2 vUv;
        void main() { vFade = aFade; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }`,
      fragmentShader: `varying float vFade; varying vec2 vUv;
        void main() {
          float body = smoothstep(0.,.25,vUv.x)*smoothstep(1.,.75,vUv.x) * smoothstep(0.,.35,vUv.y)*smoothstep(1.,.65,vUv.y);
          gl_FragColor = vec4(vec3(1.),body*vFade);
          #include <colorspace_fragment>
        }`,
    }), STREAKS);
    streakMesh.frustumCulled = false;
    streakMesh.renderOrder = 6;
    scene.add(streakMesh);
    const PUFFS = 70;
    const puffs = Array.from({ length: PUFFS }, () => ({ life: 0, age: 9 }));
    let puffCursor = 0;
    const puffMesh = new T.InstancedMesh(new T.PlaneGeometry(3, 3), aquatic(new T.MeshLambertMaterial({ color: '#e2d8b0', map: globalThis.HushPuffMap(T), transparent: true, opacity: .8, depthWrite: false })), PUFFS);
    puffMesh.frustumCulled = false;
    puffMesh.count = 0;
    scene.add(puffMesh);
    function sandPuff(x, y, z, size, life) {
      Object.assign(puffs[puffCursor], { x, y, z, size, life, age: 0, spin: randomAt(x, z) * TAU });
      puffCursor = (puffCursor + 1) % PUFFS;
    }
    // Spray: drops thrown up where something breaks the surface. They fly, fall and are gone.
    const DROPS = 420;
    const drops = Array.from({ length: DROPS }, () => ({ life: 0, age: 9 }));
    let dropCursor = 0;
    // Each drop is a dab of paint, not a solid: a short ragged stroke, thick at the head, lying along the way it flies.
    const dropMap = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128;
      const g = c.getContext('2d');
      let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      g.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const x = 32 + (rnd() - .5) * 26, top = 14 + rnd() * 30, len = 30 + rnd() * 62;
        g.strokeStyle = 'rgba(' + (rnd() < .3 ? '196,234,232' : '246,253,250') + ',' + (.18 + rnd() * .38).toFixed(2) + ')';
        g.lineWidth = 3 + rnd() * 7;
        g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + (rnd() - .5) * 10, top + len * .5, 32 + (x - 32) * .25, Math.min(122, top + len)); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,250,0.92)'; g.beginPath(); g.ellipse(31, 30, 11, 15, .15, 0, 7); g.fill();
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
      return map;
    })();
    const dropMesh = new T.InstancedMesh(new T.PlaneGeometry(2.6, 5.2), new T.MeshBasicMaterial({ map: dropMap, transparent: true, depthWrite: false }), DROPS);
    dropMesh.frustumCulled = false;
    dropMesh.count = 0;
    scene.add(dropMesh);
    function spray(x, z, count, power, spread, lean = null) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU, out = Math.sqrt(Math.random()), drop = drops[dropCursor];
        dropCursor = (dropCursor + 1) % DROPS;
        drop.x = x + Math.cos(a) * out * spread * .5; drop.z = z + Math.sin(a) * out * spread * .5; drop.y = .5;
        drop.vx = Math.cos(a) * out * power * .55 + (lean ? lean[0] : 0); drop.vz = Math.sin(a) * out * power * .55 + (lean ? lean[1] : 0);
        drop.vy = power * (.55 + Math.random() * .6);
        drop.size = (.45 + Math.random() * .8) * clamp(power / 30, .7, 2.6); drop.age = 0; drop.life = 4;
      }
    }
    function drawSpray(dt) {
      let n = 0;
      for (const drop of drops) {
        if (drop.age >= drop.life) continue;
        drop.age += dt; drop.vy -= 95 * dt;
        drop.x += drop.vx * dt; drop.y += drop.vy * dt; drop.z += drop.vz * dt;
        if (drop.y < -.5) { drop.age = drop.life; continue; }
        dummy.position.set(drop.x, drop.y, drop.z);
        dummy.rotation.set(-.95, 0, Math.atan2(-drop.vx, drop.vy * .8 - drop.vz * .6));
        const thin = clamp(1.25 - drop.age * .5, .35, 1);
        dummy.scale.set(drop.size * thin, drop.size * thin * (1 + clamp(Math.abs(drop.vy) * .012, 0, .8)), 1);
        dummy.updateMatrix();
        dropMesh.setMatrixAt(n++, dummy.matrix);
      }
      dummy.scale.setScalar(1);
      dropMesh.count = n;
      dropMesh.instanceMatrix.needsUpdate = true;
    }
    function drawPuffs(dt) {
      let n = 0;
      for (const puff of puffs) {
        puff.age += dt;
        if (puff.age >= puff.life) continue;
        const t = puff.age / puff.life, grow = 1 - (1 - t) ** 2;
        dummy.position.set(puff.x + Math.cos(puff.spin) * grow * puff.size * .4, puff.y + grow * puff.size * .45, puff.z + Math.sin(puff.spin) * grow * puff.size * .4);
        dummy.rotation.set(-.95, 0, puff.spin + t * .6);
        const s = puff.size * (.35 + grow * .9) * (1 - t * t * .5);
        dummy.scale.set(s, s * (1 - t * .3), 1);
        dummy.updateMatrix();
        puffMesh.setMatrixAt(n++, dummy.matrix);
      }
      dummy.scale.setScalar(1);
      puffMesh.count = n;
      puffMesh.instanceMatrix.needsUpdate = true;
    }
    // Fire and black smoke: a ship that is badly holed burns. Dark billows climb and lean down the wind, and at their foot the
    // fire is the brightest thing in the frame (orange against black, as in a painted battle).
    const PYRE = 110;
    const pyres = Array.from({ length: PYRE }, () => ({ age: 9, life: 0 }));
    let pyreCursor = 0;
    // Smoke and flame are soft cards that face the eye: a ragged, rolling puff painted in the shader (lit on the sun's
    // side, darker and bluer underneath), never a solid lump. The instance colour carries turn, age and a seed.
    const puffMaterial = (fire) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: fire ? T.AdditiveBlending : T.NormalBlending,
      uniforms: { uSunTint: shared.uSunTint, uTime: shared.uTime },
      vertexShader: `varying vec2 vP; varying vec3 vI;
        void main() { vI = instanceColor; vP = position.xy * 2.;
          vec3 c = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float s = length(instanceMatrix[0].xyz), a = vI.x * 6.2832;
          vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s * 2.; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vP; varying vec3 vI; uniform vec4 uSunTint; uniform float uTime;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
        float fbm(vec2 p) { return vn(p) * .55 + vn(p * 2.1 + 7.) * .3 + vn(p * 4.3 + 13.) * .15; }
        void main() { float t = vI.y; vec2 p = vP, q = p * 1.7 + vI.z * 31. + vec2(0., -t * 1.4);
          float roll = fbm(q), d = length(p) + (roll - .5) * .62;
          float body = 1. - smoothstep(.34, .98, d); if (body < .01) discard;
          ${fire ? `float core = 1. - smoothstep(0., .62, d); vec3 col = mix(vec3(1., .22, .04), vec3(1., .86, .42), core * core);
            gl_FragColor = vec4(col * body * (1. - t) * 1.25, 1.);`
          : `float lump = fbm(q * 2.3 + 3.), top = clamp(p.y * .5 + .5 + (lump - .5) * .7, 0., 1.);
            vec3 col = mix(vec3(.085, .08, .105), vec3(.34, .31, .30) * mix(vec3(1.), uSunTint.rgb, .6) * (.55 + uSunTint.a * .6), top * top);
            col = mix(col, vec3(.52, .50, .50), smoothstep(.45, 1., t) * .5);                       // it pales as it thins
            float fade = smoothstep(0., .10, t) * (1. - smoothstep(.55, 1., t));
            gl_FragColor = vec4(col, body * fade * (.86 - lump * .25));`} }` });
    const pyreSmoke = new T.InstancedMesh(new T.PlaneGeometry(1, 1), puffMaterial(false), PYRE);
    const pyreFire = new T.InstancedMesh(new T.PlaneGeometry(1, 1), puffMaterial(true), PYRE);
    const puffInk = new T.Color();
    for (const mesh of [pyreSmoke, pyreFire]) { mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 9; mesh.setColorAt(0, puffInk); scene.add(mesh); }
    function burn(x, z, size, fire = true) {
      const w = shared.uWind.value, r1 = Math.random(), r2 = Math.random();
      Object.assign(pyres[pyreCursor], { x: x + (r1 - .5) * size * .8, y: 4 + r2 * 4, z: z + (r2 - .5) * size * .8, vx: w.x * (9 + r1 * 8), vz: w.y * (9 + r1 * 8), rise: 20 + r2 * 14,
        size: size * (.30 + r1 * .28), life: 3.2 + r2 * 2.2, age: 0, fire: false, spin: r1 * TAU });
      pyreCursor = (pyreCursor + 1) % PYRE;
      if (fire) {
        Object.assign(pyres[pyreCursor], { x: x + (r2 - .5) * size * .5, y: 12 + r1 * 8, z: z + (r1 - .5) * size * .5, vx: w.x * 4, vz: w.y * 4, rise: 22 + r1 * 16, size: size * (.30 + r2 * .22), life: .55 + r1 * .5, age: 0, fire: true, spin: r2 * TAU });
        pyreCursor = (pyreCursor + 1) % PYRE;
      }
    }
    // Dread on the great scale (dread3d.js): an eye as wide as a bay that opens under the keel, and the back of the worm
    // under the graveyard, which comes up hump by hump and is taken for islands until one moves.
    let softTick = 0;
    const bolters = [];
    const allyStands = new Map();
    const deep = { eye: null, humps: [], maw: null, coil: null, seen: 0 };
    const deepMake = (kind, seed) => globalThis.HushDread ? globalThis.HushDread.build(T, kind, seed, { material: (k, m) => k === 'glow' ? m : aquatic(m) }) : null;
    function drawDread(state, dt) {
      if (!globalThis.HushDread) return;
      const b = state.boat, gaze = state.gaze;
      if (gaze && !deep.eye) { deep.eye = deepMake('eye', 7); if (deep.eye) { scene.add(deep.eye.group); deep.eye.open = 0; realmFx?.adoptEye(deep.eye); } }
      if (deep.eye) {
        const eye = deep.eye, want = gaze ? clamp(gaze.open ?? 1, 0, 1) : 0;
        eye.open += (want - eye.open) * Math.min(1, dt * 1.4);
        eye.group.visible = eye.open > .01 || Boolean(gaze);
        if (gaze) {
          const size = gaze.size || 420;
          // A little to one side, so the skiff rides over the rim of it and both are seen.
          eye.group.position.set(gaze.x - size * .2, -34 - size * .05, gaze.y - size * .1);
          eye.group.scale.setScalar(size * .7);
          eye.look = gaze.look || [0, 0];
          if (want > .5 && eye.open < .5 && time - deep.seen > 20) { deep.seen = time; shake = Math.max(shake, 1.6); }
        }
        if (eye.group.visible) eye.update(dt, { time, open: eye.open, look: eye.look || [0, 0], anger: clamp(state.dread || 0, 0, 1) });
      }
      const worm = state.worm, humps = worm && worm.stage !== 'gone' ? worm.humps || [] : [];
      humps.forEach((h, i) => {
        let body = deep.humps[i];
        if (!body) { body = deep.humps[i] = deepMake('hump', 11 + i * 17); if (!body) return; scene.add(body.group); body.was = 0; body.slid = i * 37; }
        const r = (h.r || 90) * .8, up = clamp(h.up ?? 1, 0, 1);
        // It lies as still as an island until the head is up; then the whole back runs through the water.
        body.rate = (body.rate || 0) + ((worm.stage === 'rise' || worm.stage === 'fight' ? 30 : h.sinking ? 16 : 0) - (body.rate || 0)) * Math.min(1, dt * .8);
        body.slid += body.rate * dt;
        body.group.visible = up > .01;
        body.group.position.set(h.x, (up - 1) * r * .62, h.y);
        body.group.rotation.y = -(h.angle || 0);
        body.group.scale.setScalar(r);
        body.update(dt, { time, up, slide: body.slid });
        // Water pours off it as it comes up, and closes over it as it goes.
        if (Math.abs(up - body.was) > .002 && up > .05 && up < .98 && Math.random() < dt * 14) { const a = Math.random() * TAU; spray(h.x + Math.cos(a) * r * .8, h.y + Math.sin(a) * r * .5, 6, 1.2, 20, 0); ripple(h.x, h.y, r * 1.5, 2.4, .7); }
        if (body.was < .08 && up >= .08) shake = Math.max(shake, 1.2);
        body.was = up;
      });
      for (let i = humps.length; i < deep.humps.length; i++) if (deep.humps[i]) deep.humps[i].group.visible = false;
      const head = worm && worm.head;
      if (head && !deep.maw) { deep.maw = deepMake('maw', 5); if (deep.maw) scene.add(deep.maw.group); }
      if (deep.maw) {
        deep.maw.group.visible = Boolean(head) && (head.up ?? 1) > .01;
        if (head) {
          const up = clamp(head.up ?? 1, 0, 1), R = head.r || 105, dx = b.x - head.x, dy = b.y - head.y, d = Math.hypot(dx, dy) || 1;
          deep.maw.group.position.set(head.x, (up - 1) * R * 3.9, head.y);
          const moves = state.hazards || [], bite = moves.some(z => z.as === 'maw'), struck = state.boss && state.boss.id === worm.id ? clamp((state.boss.flash || state.boss.hurt || 0), 0, 1) : 0;
          deep.lunge = (deep.lunge || 0) + ((bite ? 1 : 0) - (deep.lunge || 0)) * Math.min(1, dt * 3);
          if (up > .05 && up < .97 && Math.random() < dt * 20) { const a = Math.random() * TAU; spray(head.x + Math.cos(a) * R * 1.1, head.y + Math.sin(a) * R * 1.1, 8, 1.6, 26, 0); ripple(head.x, head.y, R * 2.2, 2.6, .8); shake = Math.max(shake, .9); }
          deep.maw.group.rotation.y = -(head.angle || 0);
          deep.maw.group.scale.setScalar(R);
          deep.maw.update(dt, { time, gape: clamp(head.gape ?? (state.boss && state.boss.attack ? 1 : .22 + .1 * Math.sin(time * .7)), 0, 1), look: [dx / d, dy / d], hurt: struck, lunge: clamp(head.lunge ?? deep.lunge, 0, 1) });
        }
      }
      // Far down in the pit a loop of it lies still, and is only ever half seen.
      const pit = (state.landmarks || []).find(m => m.kind === 'graveyard' && Math.abs(m.x - b.x) < 1600 && Math.abs(m.y - b.y) < 1600);
      if (pit && !deep.coil) { deep.coil = deepMake('coil', 3); if (deep.coil) scene.add(deep.coil.group); }
      if (deep.coil) {
        deep.coil.group.visible = Boolean(pit);
        if (pit) { deep.coil.group.position.set(pit.x, -150, pit.y); deep.coil.group.scale.setScalar(Math.min(520, (pit.radius || 900) * .55)); deep.coil.update(dt, { time, slide: time * 9 }); }
      }
    }
    function drawPyre(dt) {
      let ns = 0, nf = 0;
      for (const p of pyres) {
        if (p.age >= p.life) continue;
        p.age += dt;
        const t = p.age / p.life;
        if (t >= 1) continue;
        p.x += p.vx * dt * (.4 + t); p.z += p.vz * dt * (.4 + t); p.y += p.rise * dt * (p.fire ? 1 : 1 - t * .45);
        const s = p.fire ? p.size * (1 - t) : p.size * Math.min(1, .35 + t * 2.4) * (t > .72 ? (1 - t) / .28 : 1);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(.001, s * (p.fire ? 1.25 : 1.7)));
        dummy.updateMatrix();
        puffInk.setRGB((p.spin / TAU + t * .12) % 1, t, (p.spin * 7.13) % 1);
        if (p.fire) { pyreFire.setColorAt(nf, puffInk); pyreFire.setMatrixAt(nf++, dummy.matrix); } else { pyreSmoke.setColorAt(ns, puffInk); pyreSmoke.setMatrixAt(ns++, dummy.matrix); }
      }
      dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0);
      pyreSmoke.count = ns; pyreFire.count = nf;
      pyreSmoke.instanceMatrix.needsUpdate = true; pyreFire.instanceMatrix.needsUpdate = true;
      pyreSmoke.instanceColor.needsUpdate = true; pyreFire.instanceColor.needsUpdate = true;
    }
    function shed(x, z, vx, vz, turn, length, life, strength) {
      Object.assign(streaks[streakCursor], { x, z, vx, vz, turn, length, life, age: 0, strength });
      streakCursor = (streakCursor + 1) % STREAKS;
    }
    // The wake: long strands drawn from the bow and the stern, following the path the hull took. They ease apart at a third of
    // the boat's speed, wander, and fray into broken brush lines before they sink.
    const TRAIL = 150, WAKE_LIFE = 4.6;
    const strands = [-1, 1].flatMap(side => [
      { ahead: 31, base: 4, spread: 1, width: 1.45, power: 1 }, { ahead: 29, base: 5, spread: .84, width: .8, power: .7 },
      { ahead: 16, base: 11, spread: .60, width: 1.0, power: .55 }, { ahead: -30, base: 10, spread: .36, width: 1.1, power: .75 },
      { ahead: -36, base: 6, spread: .20, width: .75, power: .6 }, { ahead: -38, base: 2, spread: .07, width: .7, power: .4 },
    ].map(strandShape => ({ ...strandShape, side })));
    const trail = [];
    let trailRun = 0, trailX = 0, trailZ = 0;
    const wakeGeometry = new T.BufferGeometry();
    const wakeAtlas = new T.BufferAttribute(new Float32Array(strands.length * TRAIL * 2 * 3), 3);
    const wakeInk = new T.BufferAttribute(new Float32Array(strands.length * TRAIL * 2 * 4), 4);
    wakeGeometry.setAttribute('position', wakeAtlas);
    wakeGeometry.setAttribute('aInk', wakeInk);
    {
      const index = [];
      strands.forEach((_, k) => {
        for (let i = 1; i < TRAIL; i++) { const n = (k * TRAIL + i) * 2; index.push(n - 2, n - 1, n, n, n - 1, n + 1); }
      });
      wakeGeometry.setIndex(index);
    }
    const wakeMesh = new T.Mesh(wakeGeometry, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `attribute vec4 aInk; varying vec4 vInk;
        void main() { vInk = aInk; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec4 vInk;
        ${noiseGLSL}
        void main() {
          float strandId = floor(vInk.w), old = fract(vInk.w);
          float dry = vnoise(vec2(vInk.z*.040,strandId*7.3))*.65 + vnoise(vec2(vInk.z*.17,strandId*3.1+vInk.y*.8))*.35;
          float ink = smoothstep(.16+old*.42,.40+old*.42,dry);
          float body = 1.-smoothstep(.35,1.,abs(vInk.y)+(vnoise(vec2(vInk.z*.30,vInk.y*3.+strandId))-.5)*.7);
          gl_FragColor = vec4(vec3(.86,.97,.94),ink*body*vInk.x);
          #include <colorspace_fragment>
        }`,
    }));
    wakeMesh.frustumCulled = false;
    wakeMesh.renderOrder = 6;
    scene.add(wakeMesh);
    function layWake(b, cos, sin, speed, dt) {
      const step = Math.hypot(b.x - trailX, b.y - trailZ);
      if (step > 60) trail.length = 0;
      else trailRun += step;
      trailX = b.x; trailZ = b.y;
      for (const mark of trail) mark.age += dt;
      while (trail.length && trail[0].age >= WAKE_LIFE) trail.shift();
      const here = { x: b.x, z: b.y, cos, sin, speed, run: trailRun, age: 0 };
      const last = trail[trail.length - 1];
      if (speed > 8 && (!last || trailRun - last.run > 7)) {
        trail.push(here);
        if (trail.length > TRAIL - 1) trail.shift();
      }
      const marks = trail.length;
      strands.forEach((strandShape, k) => {
        const { side, ahead, base, spread, width, power } = strandShape;
        for (let i = 0; i < TRAIL; i++) {
          const mark = i < marks ? trail[i] : here;
          const t = mark.age, old = Math.min(.99, t / WAKE_LIFE);
          const wander = (smooth(mark.run * .017 + k * 9.7, k * 3.1) - .5) * Math.min(t, 2.6) * 10 * (.35 + spread);
          const out = side * (base + spread * mark.speed * .354 * (1 - Math.exp(-.75 * t)) / .75) + wander;
          const half = width * (.7 + t * .55) * (.6 + smooth(mark.run * .05 + k * 5, k) * .8);
          const x = mark.x + mark.cos * ahead - mark.sin * out, z = mark.z + mark.sin * ahead + mark.cos * out;
          const fade = i > marks ? 0 : power * clamp((mark.speed - 8) / 95, 0, 1) * Math.min(1, .35 + t * 5) * (1 - old) ** 1.4 * .9;
          const n = (k * TRAIL + i) * 2;
          wakeAtlas.setXYZ(n, x + mark.sin * half, .36, z - mark.cos * half);
          wakeAtlas.setXYZ(n + 1, x - mark.sin * half, .36, z + mark.cos * half);
          wakeInk.setXYZW(n, fade, -1, mark.run, k + old);
          wakeInk.setXYZW(n + 1, fade, 1, mark.run, k + old);
        }
      });
      wakeAtlas.needsUpdate = true;
      wakeInk.needsUpdate = true;
    }
    const LAPS = 14, ARC = 26, LAP_LIFE = 2.6;
    const laps = Array.from({ length: LAPS }, () => ({ age: 9 }));
    const lapGeometry = new T.BufferGeometry();
    const lapAtlas = new T.BufferAttribute(new Float32Array(LAPS * ARC * 2 * 3), 3), lapInk = new T.BufferAttribute(new Float32Array(LAPS * ARC * 2 * 4), 4);
    lapGeometry.setAttribute('position', lapAtlas);
    lapGeometry.setAttribute('aInk', lapInk);
    {
      const index = [];
      for (let k = 0; k < LAPS; k++) for (let i = 1; i < ARC; i++) { const n = (k * ARC + i) * 2; index.push(n - 2, n - 1, n, n, n - 1, n + 1); }
      lapGeometry.setIndex(index);
    }
    const lapMesh = new T.Mesh(lapGeometry, wakeMesh.material);
    lapMesh.frustumCulled = false;
    lapMesh.renderOrder = 6;
    lapMesh.name = 'laps';
    scene.add(lapMesh);
    let lapCursor = 0, lapRollWas = 0, lapPitchWas = 0, lapAt = 0;
    function lap(b, cos, sin, from, to, power) {
      Object.assign(laps[lapCursor], { x: b.x, z: b.y, cos, sin, from, to, power, age: 0, seed: Math.random() * 500 });
      lapCursor = (lapCursor + 1) % LAPS;
    }
    function keepLaps(b, cos, sin, speed, dt) {
      const still = 1 - clamp((speed - 20) / 60, 0, 1);
      if (still > 0 && time > lapAt) {
        // (The end of a swing is where the speed of it changes sign: that side of the hull is at its lowest.)
        if (hullRollV * lapRollWas < 0 && Math.abs(hullRoll) > .0008) {
          const side = hullRoll > 0 ? 1 : -1, power = still * clamp(.66 + Math.abs(hullRoll) * 9, 0, 1);
          lap(b, cos, sin, side * .28, side * 2.86, power); lapAt = time + .34;
        } else if (hullPitchV * lapPitchWas < 0 && Math.abs(hullPitch) > .001) {
          const end = hullPitch < 0 ? 0 : Math.PI, power = still * clamp(.6 + Math.abs(hullPitch) * 8, 0, 1);
          lap(b, cos, sin, end - 1.15, end + 1.15, power); lapAt = time + .34;
        }
      }
      lapRollWas = hullRollV; lapPitchWas = hullPitchV;
      laps.forEach((w, k) => {
        const live = w.age < LAP_LIFE;
        if (live) w.age += dt;
        const old = Math.min(.99, w.age / LAP_LIFE), out = 30 * (1 - Math.exp(-1.1 * w.age));
        for (let i = 0; i < ARC; i++) {
          const t = i / (ARC - 1), a = live ? w.from + (w.to - w.from) * t : 0;
          const wob = live ? (smooth(w.seed + i * .23, k * 3.7) - .5) * (2 + w.age * 7) : 0;
          const u = Math.cos(a) * (34 + out * .8 + wob), v = Math.sin(a) * (13 + out + wob);
          const x = live ? w.x + w.cos * u - w.sin * v : 0, z = live ? w.z + w.sin * u + w.cos * v : 0;
          const half = 1.7 + w.age * 1.4, len = Math.hypot(Math.cos(a) / 34, Math.sin(a) / 13) || 1;
          const nu = Math.cos(a) / 34 / len, nv = Math.sin(a) / 13 / len, nx = (w.cos || 0) * nu - (w.sin || 0) * nv, nz = (w.sin || 0) * nu + (w.cos || 0) * nv;
          const fade = live ? w.power * Math.sin(Math.PI * t) ** .5 * Math.min(1, w.age * 6) * (1 - old) ** 1.1 * 1.55 : 0;
          const n = (k * ARC + i) * 2;
          lapAtlas.setXYZ(n, x + nx * half, .37, z + nz * half);
          lapAtlas.setXYZ(n + 1, x - nx * half, .37, z - nz * half);
          lapInk.setXYZW(n, fade, -1, (w.seed || 0) + i * 5, k + old);
          lapInk.setXYZW(n + 1, fade, 1, (w.seed || 0) + i * 5, k + old);
        }
      });
      lapAtlas.needsUpdate = true;
      lapInk.needsUpdate = true;
    }
    const pendingEvents = [];
    const extras = globalThis.HushScenery?.create({ scene, aquatic, boulderGeometry, tuftGeometry, bedAt, ripple,
      climesAt, biomeOf, seabed, coneAt, coneCell: CONE, padSpots });
    let dread = 0;
    const labels = [];
    const projector = new T.Vector3();
    const ray = new T.Raycaster();
    const surface = new T.Plane(new T.Vector3(0, 1, 0), 0);
    const hit = new T.Vector3();

    const immediate = ['reeffry', 'lilyray', 'mossback', 'lanternnewt', 'ribbonscale', 'cairnback', 'drowncoil', 'knotmother', 'palechoir'];
    const ready = Promise.all(immediate.filter(key => !savedPalettes[key] && !globalThis.HushBosses?.has(key) && sourceArt[key])
      .map(key => loadImage(sourceArt[key]).then(image => { art[key] = image; }).catch(() => {})));

    function resize() {
      const bounds = canvas.getBoundingClientRect();
      globalThis.HushLook = (name) => { look = name === 'old' || name === 'glade' || name === 'fine' ? name : look === 'fine' ? 'old' : look === 'old' ? 'glade' : 'fine'; resize(); return look; };
      view.width = Math.max(bounds.width, 1);
      view.height = Math.max(bounds.height, 1);
      view.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(flat ? view.dpr / 3.2 : view.dpr * pace.scale);
      renderer.setSize(view.width, view.height, false);
      // The fine look paints on a canvas up to half as fine again as the screen (never more than about 1600 lines), so models keep their drawing.
      const strokes = (flat ? .5 : look === 'old' ? .82 : look === 'fine' ? clamp(1600 / Math.max(1, view.height * renderer.getPixelRatio()), 1, 1.5) : 1) * renderer.getPixelRatio();
      easel.setSize(Math.max(2, Math.round(view.width * strokes)), Math.max(2, Math.round(view.height * strokes)));
      bloomA.setSize(Math.max(2, easel.width >> 2), Math.max(2, easel.height >> 2)); bloomB.setSize(bloomA.width, bloomA.height);
      softA.setSize(bloomA.width, bloomA.height); softB.setSize(bloomA.width, bloomA.height);
      { const fine = clamp(view.height * strokes / 900, .8, 2); paintUniforms.uPixel.value.set(fine / easel.width, fine / easel.height); }
      const brush = clamp(view.height * strokes / 760, .75, 2.2);
      paint.uniforms.uTexel.value.set(brush / easel.width, brush / easel.height);
      paint.uniforms.uAspect.value = view.width / view.height;
      water.style.imageRendering = flat ? 'pixelated' : 'auto';
      camera.aspect = view.width / view.height;
      camera.fov = clamp(34 * 1.6 / Math.max(.9, Math.min(camera.aspect, 1.9)) * .95, 28, 46);
      camera.updateProjectionMatrix();
      const width = Math.round(view.width * view.dpr), height = Math.round(view.height * view.dpr);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    }

    function point(x, y) {
      const bounds = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((x - bounds.left) / bounds.width * 2 - 1, -(y - bounds.top) / bounds.height * 2 + 1), camera);
      if (!ray.ray.intersectPlane(surface, hit)) return { x: anchorX, y: anchorZ };
      return { x: hit.x, y: hit.z };
    }

    const EMOTES = {
      spot: ['!', '#ffd24a', '#3a2a08'], hunt: ['!', '#fff3d6', '#3a2a08'], omen: ['?', '#cfd6ff', '#1a2040'], discovery: ['?', '#fff3d6', '#3a2a08'],
      boss: ['!!', '#ff5a4a', '#fff'], damage: ['\u00d7', '#ff8a7a', '#3a0a08'], wreck: ['\u00d7', '#ff5a4a', '#fff'], catch: ['\u2665', '#ffd6dc', '#c0283a'],
      befriend: ['\u2665', '#ffd6dc', '#c0283a'], escape: ['\u2026', '#e8ecef', '#39424a'], pickup: ['\u2605', '#ffe9a8', '#8a5a08'], treasure: ['\u2605', '#ffe9a8', '#8a5a08'],
      levelup: ['\u2605', '#ffd24a', '#5a3a00'], quest: ['\u2605', '#ffd24a', '#5a3a00'], rod: ['\u2605', '#ffd24a', '#5a3a00'], excavate: ['\u2605', '#ffe9a8', '#8a5a08'],
    };
    const emoteMaps = new Map();
    function emoteMap(kind) {
      if (emoteMaps.has(kind)) return emoteMaps.get(kind);
      const [glyph, fill, ink] = EMOTES[kind], c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = fill; g.strokeStyle = '#1c2226'; g.lineWidth = 7;
      g.beginPath(); g.arc(64, 56, 46, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(50, 96); g.lineTo(64, 124); g.lineTo(78, 96); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = fill; g.fillRect(48, 86, 32, 12);
      g.fillStyle = ink; g.font = 'bold ' + (glyph.length > 1 ? 58 : 76) + 'px "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(glyph, 64, glyph === '\u2026' ? 44 : 60);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      emoteMaps.set(kind, map);
      return map;
    }
    const emote = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false }));
    emote.renderOrder = 30;
    emote.visible = false;
    scene.add(emote);
    let emoteAt = -9, emoteRank = 0;
    function react(kind, rank = 1) {
      return; // the interface shows reactions now, outside the paint filter
      if (!EMOTES[kind] || (time - emoteAt < 1.1 && rank < emoteRank)) return;
      emote.material.map = emoteMap(kind);
      emote.material.needsUpdate = true;
      emoteAt = time; emoteRank = rank;
    }
    // A hunter's icon for each of the great ones: the real body, shot once on a small stage, laid over a brushed seal of
    // its own colour. The interface uses them on the name card, the health bar, the chart and the field book.
    const SEALS = { hundredth: '#e0b050', keptone: '#c8322a', custodian: '#e3b02e', hydra: '#d9a83a', gravecrab: '#2fa8a0', hearthback: '#3b5f96',
      spiralking: '#7d52c8', knotmother: '#e2bd48', lilyking: '#e86a8a', palewalker: '#e8843a', frostwing: '#3a4f96' };
    const portraits = new Map();
    function portrait(id) {
      if (globalThis.HushBossIcons?.has(id)) return globalThis.HushBossIcons.url(id, 160);   // the drawn flat icon
      if (portraits.has(id)) return portraits.get(id);
      let url = null;
      try {
        const body = globalThis.HushBosses?.has(id) ? globalThis.HushBosses.build(T, id, 7, {}) : null;
        if (body && typeof document !== 'undefined') {
          const px = 192, stage = new T.Scene(), target = new T.WebGLRenderTarget(px, px);
          stage.add(new T.HemisphereLight('#ffffff', '#5a6a86', 1.9));
          const key = new T.DirectionalLight('#fff0d0', 2.4); key.position.set(2, 4, 3); stage.add(key);
          stage.add(body.group);
          body.update(.016, { time: 1.3, awake: 1, hp: 1, phase: 1, hurt: 0, attack: null, pace: 0, turn: 0 });
          body.group.traverse(o => { if (o.isMesh && (o.material.transparent || o.material.blending === T.AdditiveBlending) && !o.material.map) o.visible = false; });
          body.group.updateMatrixWorld(true);
          const box = new T.Box3();
          body.group.traverse(o => { if (o.isMesh && o.visible && o.geometry) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
          box.min.y = Math.max(box.min.y, -.12);
          const mid = box.getCenter(new T.Vector3()), far = box.getSize(new T.Vector3()).length() * .5;
          const eye = new T.PerspectiveCamera(26, 1, .05, 60);
          eye.position.copy(mid).add(new T.Vector3(1.5, 1.25, 1.7).normalize().multiplyScalar(far / Math.tan(13 * Math.PI / 180) * .86));
          eye.lookAt(mid);
          const was = renderer.getRenderTarget(), color = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
          renderer.setRenderTarget(target); renderer.setClearColor('#000000', 0); renderer.clear(); renderer.render(stage, eye);
          const raw = new Uint8Array(px * px * 4);
          renderer.readRenderTargetPixels(target, 0, 0, px, px, raw);
          renderer.setRenderTarget(was); renderer.setClearColor(color, alpha);
          const shot = document.createElement('canvas'); shot.width = shot.height = px;
          const sg = shot.getContext('2d'), image = sg.createImageData(px, px);
          for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
            const from = ((px - 1 - y) * px + x) * 4, to = (y * px + x) * 4;
            for (let c = 0; c < 3; c++) image.data[to + c] = Math.round(255 * Math.pow(raw[from + c] / 255, 1 / 2.2));
            image.data[to + 3] = raw[from + 3];
          }
          sg.putImageData(image, 0, 0);
          const out = document.createElement('canvas'); out.width = out.height = px;
          const g = out.getContext('2d'), tone = SEALS[id] || '#8a2a22';
          // The seal: a few fat dry strokes, not a clean disc.
          g.translate(px / 2, px / 2);
          for (let i = 0; i < 26; i++) {
            const a = randomAt(i, 3.3) * TAU, r0 = px * (.30 + randomAt(i, 9) * .12);
            g.fillStyle = tone; g.globalAlpha = .34 + randomAt(i, 5) * .3;
            g.beginPath(); g.ellipse(Math.cos(a) * px * .07, Math.sin(a) * px * .07, r0, r0 * (.72 + randomAt(i, 2) * .25), a, 0, TAU); g.fill();
          }
          g.globalAlpha = .9; g.strokeStyle = '#f4ead0'; g.lineWidth = px * .018; g.beginPath(); g.arc(0, 0, px * .445, .3, TAU - .5); g.stroke();
          g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0);
          g.shadowColor = 'rgba(10,14,20,.55)'; g.shadowBlur = 0; g.shadowOffsetX = px * .012; g.shadowOffsetY = px * .02;
          g.drawImage(shot, px * .04, px * .02, px * .92, px * .92);
          url = out.toDataURL('image/png');
          target.dispose(); body.dispose();
        }
      } catch (error) { console.warn('portrait', id, error); }
      portraits.set(id, url);
      return url;
    }
    globalThis.HushPortrait = portrait;

  // The radiant one: a rare animal seen by its light, not by a notice. A soft gold halo with a hot core rides just under
  // the surface over it (seen even while the body is down), motes drift up from it, and rings open on the water above.
  const glints = [];
  function glintTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,252,230,1)'); r.addColorStop(.12, 'rgba(255,236,150,.85)'); r.addColorStop(.4, 'rgba(255,210,90,.22)'); r.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  // Eggs on the bed: a speckled egg in a ring of weed, breathing; the better the tier the more it glows.
  const eggBodies = new Map();
  const EGG_HUES = ['#d9e2d2', '#5fb0ff', '#b477ff', '#ff6a4a', '#ffc94a', '#fff6d8'];
  function eggSkin(color, seed) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 64, 64);
    const grad = g.createLinearGradient(0, 0, 0, 64); grad.addColorStop(0, 'rgba(255,255,255,.35)'); grad.addColorStop(1, 'rgba(20,30,50,.35)'); g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? 'rgba(30,40,60,.35)' : 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(rnd() * 64, rnd() * 64, 1.5 + rnd() * 5, 1.5 + rnd() * 3.5, rnd() * 3, 0, TAU); g.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function drawEggs(state, dt, bedAt, aquatic) {
    const sites = state.eggSites || [], live = new Set();
    for (const e of sites) {
      live.add(e.id);
      let b = eggBodies.get(e.id);
      if (!b) {
        const group = new T.Group(), hue = EGG_HUES[e.tier] || EGG_HUES[0], big = 13 + e.tier * 2;
        const geo = new T.SphereGeometry(big, 9, 7); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y * 1.32); const k = y > 0 ? 1 - y / big * .22 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals(); }
        const egg = new T.Mesh(geo, aquatic(new T.MeshLambertMaterial({ map: eggSkin(hue, e.seed || 1), emissive: new T.Color(hue), emissiveIntensity: .38 + e.tier * .12, flatShading: true }))); egg.castShadow = true; egg.rotation.z = .25;
        const nest = new T.Mesh(new T.TorusGeometry(big * 1.25, big * .32, 5, 11), aquatic(new T.MeshLambertMaterial({ color: '#5a7a3a', flatShading: true }))); nest.rotation.x = Math.PI / 2; nest.position.y = -1;
        group.add(egg, nest);
        glintMap = glintMap || glintTexture();
        const halo = new T.Sprite(new T.SpriteMaterial({ map: glintMap, color: hue, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: .0, fog: false })); halo.renderOrder = 12; group.add(halo);
        scene.add(group); b = { group, egg, halo, big, ring: 0 }; eggBodies.set(e.id, b);
      }
      // It rests on the bed (held up a little over very deep water, where it could not be seen at all) and rises as the line winds.
      const bed = -Math.min(bedAt(e.x, e.y), 62) + b.big * .6, up = e.rise || 0;
      b.group.position.set(e.x + Math.sin(time * 9) * up * 2.5, bed + (3 - bed) * up * up, e.y); b.egg.rotation.x = Math.sin(time * .8 + e.seed % 5) * .12; b.group.rotation.y = time * .15;
      b.halo.scale.setScalar(b.big * (5 + e.tier * 1.5) * (1 + .08 * Math.sin(time * 2.1))); b.halo.material.opacity = .2 + e.tier * .06 + .08 * Math.sin(time * 3); b.halo.position.y = 4;
      // a bead of air now and then breaks the surface above it
      b.ring -= dt; if (b.ring <= 0) { b.ring = 2.4 - e.tier * .25; ripple(e.x + Math.sin(time * 3) * 8, e.y, b.big * 1.1, 1.2, .4); }
    }
    for (const [id, b] of eggBodies) if (!live.has(id)) { scene.remove(b.group); b.egg.geometry.dispose(); b.egg.material.map?.dispose(); b.egg.material.dispose(); eggBodies.delete(id); }
  }
  let glintMap = null;
    // Project a live swimming rig through the water. Red is coverage and green is
    // height: a rising wing comes into focus before its trailing edge does.
    const deepSwimmers = ['skycloak', 'hammerhead', 'snowwhale', 'chasmglider', 'reefprowler', 'soundingwhale'];
    const query = new URLSearchParams(globalThis.location?.search || '');
    // ?verify&below=all cycles the six rigs. A species ID previews just that pass.
    const preview = query.has('verify') ? query.get('below') : null;
    const cycle = preview === 'all';
    const firstKind = deepSwimmers.indexOf(preview);
    let below = null, belowNext = cycle || firstKind >= 0 ? 0 : 25, lastKind = -1, veil;
    function makeVeil() {
      const tank = new T.Scene(), eye = new T.OrthographicCamera(-.9, .9, .9, -.9, .1, 6);
      tank.background = new T.Color(0);
      tank.overrideMaterial = new T.ShaderMaterial({
        side: T.DoubleSide,
        vertexShader: `varying float height;
          void main() {
            vec4 p = modelMatrix * vec4(position, 1.);
            height = clamp(.5 + 1.55 * p.y, 0., 1.);
            gl_Position = projectionMatrix * viewMatrix * p;
          }`,
        fragmentShader: `varying float height;
          void main() { gl_FragColor = vec4(1., height, 0., 1.); }`,
      });
      // A slightly oblique projection keeps vertical fluke strokes visible from above.
      eye.position.set(0, 3, 1.75);
      eye.lookAt(0, 0, 0);
      const mask = new T.WebGLRenderTarget(256, 256, {
        generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter
      });
      const material = new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uMask: { value: mask.texture }, uRise: { value: 0 }, uTime: shared.uTime },
        vertexShader: `varying vec2 vUv, vSea;
          void main() {
            vUv = uv;
            vec4 p = modelMatrix * vec4(position, 1.);
            vSea = p.xz;
            gl_Position = projectionMatrix * viewMatrix * p;
          }`,
        fragmentShader: `uniform sampler2D uMask;
          uniform float uTime, uRise;
          varying vec2 vUv, vSea;
          ${noiseGLSL}
          void main() {
            // Refraction travels with the water, independently of the animal.
            vec2 drift = vec2(uTime * .28, -uTime * .16);
            vec2 water = vec2(vnoise(vSea * .042 + drift), vnoise(vSea * .021 - drift));
            vec2 uv = vUv + (water - .5) * .012;
            float blur = mix(3.9, 1.65, uRise);
            vec2 body = mix(textureLod(uMask, uv, blur).rg, textureLod(uMask, uv, blur + 1.3).rg, .35);
            float shade = .54 * body.r + .38 * body.g;
            gl_FragColor = vec4(.003, .014, .027, shade * uRise * (.78 + .32 * water.y));
          }`,
      });
      const mesh = new T.Mesh(new T.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2), material);
      mesh.name = 'below';
      mesh.renderOrder = sea.renderOrder - 1; // glints, foam and wakes cross its back
      mesh.visible = false;
      scene.add(mesh);
      return { tank, eye, mask, mesh };
    }
    function releaseBelow() {
      if (!below) return;
      veil.mesh.visible = false;
      veil.tank.remove(below.body.group);
      below.body.dispose();
      below = null;
    }
    function startBelow(boat) {
      const demo = cycle || (lastKind < 0 && firstKind >= 0);
      const count = deepSwimmers.length;
      // Avoid two consecutive visits from the same species.
      const offset = cycle ? 0 : Math.floor(Math.random() * (lastKind < 0 ? count : count - 1));
      const index = demo && !cycle ? firstKind : (lastKind + 1 + offset) % count;
      const kind = deepSwimmers[index];
      const body = bodyOf({ species: kind, phase: time, id: 'below-' + kind });
      if (!body) { belowNext = 2; return; }
      lastKind = index;
      veil ??= makeVeil();
      veil.tank.add(body.group);
      // Leave room for the glider's long trailing whip.
      body.group.position.x = kind === 'chasmglider' ? .25 : 0;
      const angle = demo ? -.22 : Math.random() * TAU;
      const scale = body.plan === 'ray' ? 225 : body.plan === 'whale' ? 320 : 265;
      below = {
        body, at: time, life: 17 + Math.random() * 7, lastPose: -1,
        x: boat.x, z: boat.y, angle, side: demo ? -48 : (Math.random() - .5) * 190,
        bend: (Math.random() < .5 ? -1 : 1) * (45 + Math.random() * 55),
        size: scale * (.9 + Math.random() * .2),
      };
      if (demo) below.at -= below.life * .32;
    }
    function drawBelow(state, dt) {
      if (!below) {
        belowNext -= dt;
        if (belowNext > 0 || state.boss || state.haul || state.reel || yardOn || titleOn) return;
        startBelow(state.boat);
        if (!below) return;
      }
      const { body, at, life, x, z, angle, side, bend, size } = below;
      const k = (time - at) / life;
      if (k >= 1) { releaseBelow(); belowNext = cycle ? .8 : 70 + Math.random() * 90; return; }
      const { mesh, tank, eye, mask } = veil;
      // Follow the tangent of a shallow arc. The animal commits to its course even if the boat turns.
      const phase = k * 2 - 1;
      const u = phase + .045 * Math.sin(Math.PI * phase);
      const along = 620 * u, across = side + bend * u * u;
      const c = Math.cos(angle), s = Math.sin(angle), slope = 2 * bend * u / 620;
      const rise = Math.sin(Math.PI * k);
      mesh.position.set(x + c * along - s * across, -6 - 24 * (1 - rise), z + s * along + c * across);
      mesh.rotation.y = -angle - Math.atan(slope);
      mesh.scale.setScalar(size);
      mesh.material.uniforms.uRise.value = rise;
      mesh.updateMatrixWorld();
      mesh.visible = viewVolume.intersectsObject(mesh);
      if (!mesh.visible || (below.lastPose >= 0 && time - below.lastPose < 1 / 30 - .0001)) return;
      const step = below.lastPose < 0 ? 0 : Math.min(.15, time - below.lastPose);
      below.lastPose = time;
      // Stroke rate follows the distance travelled as the animal rises and gathers speed.
      const pace = 1240 / life * (1 + .045 * Math.PI * Math.cos(Math.PI * phase)) * Math.hypot(1, slope);
      body.update(step, { time, pace, size, turn: bend / 110 });
      body.group.rotation.x = .16 * rise * bend / 100;
      body.group.rotation.z = -.13 * phase;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(mask);
      renderer.render(tank, eye);
      renderer.setRenderTarget(prev);
    }

  // For looking at it on demand (the ?verify page).
  globalThis.__belowNow = () => { belowNext = 0; };
  // The great frogs, their pads, and a red ring on the water where one means to come down.
  const frogBodies = new Map(), frogFlights = new Map();
  const blasts = [];
  function drawShots(state) {
    const live = new Set();
    for (let i = blasts.length - 1; i >= 0; i--) {
      const { ball, at } = blasts[i], k = (time - at) / .45;
      if (k >= 1) { scene.remove(ball); ball.geometry.dispose(); ball.material.dispose(); blasts.splice(i, 1); continue; }
      ball.scale.setScalar(10 + 46 * Math.sqrt(k)); ball.rotation.y = k * 2; ball.material.opacity = .9 * (1 - k); ball.material.color.set(k < .25 ? '#fff0b0' : '#f07820');
    }
    for (const shot of state.frogShots || []) {
      live.add(shot.id);
      let b = frogFlights.get(shot.id);
      if (!b) {
        const body = globalThis.HushFrogs.missile(T, shot.kind);
        const ring = new T.Mesh(new T.RingGeometry(.8, 1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff8a24', transparent: true, depthWrite: false, depthTest: false, fog: false }));
        ring.renderOrder = 11; scene.add(body, ring); b = { body, ring, x: shot.x, y: shot.y, z: shot.z, shot }; frogFlights.set(shot.id, b);
      }
      const dx = shot.x - b.x, dz = shot.y - b.y, dy = shot.z - b.z;
      b.body.position.set(shot.x, shot.z, shot.y);
      if (b.body.userData.spin) b.body.userData.spin.rotation.y += .7;
      if (shot.kind === 'grenade') { b.body.rotation.x += .22; b.body.rotation.z += .13; }
      else if (dx || dz) b.body.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YZX');
      b.x = shot.x; b.y = shot.y; b.z = shot.z; b.shot = shot;
      b.ring.visible = shot.kind === 'grenade' && !shot.pal;
      b.ring.position.set(shot.tx, 3, shot.ty); b.ring.scale.setScalar(52 * (1.15 - .15 * Math.min(1, shot.t / shot.dur))); b.ring.material.opacity = .4 + .35 * Math.sin(time * 18);
    }
    for (const [id, b] of frogFlights) if (!live.has(id)) {
      if (b.shot.kind === 'grenade') {
        spray(b.shot.tx, b.shot.ty, 70, 2.4, 30, 0);
        const ball = new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffb030', transparent: true, depthWrite: false, fog: false }));
        ball.position.set(b.shot.tx, 14, b.shot.ty); scene.add(ball); blasts.push({ ball, at: time });
      }
      scene.remove(b.body, b.ring); b.body.userData.dispose(); b.ring.geometry.dispose(); b.ring.material.dispose(); frogFlights.delete(id);
    }
  }
  const deckSpot = new T.Vector3();
  // Name tags: which is you, and which is your finja.
  const tags = {};
  function tag(id, text, colour, at) {   // a small marker: a name and a point, over whoever it is
    let el = tags[id];
    if (!el) {
      el = tags[id] = document.createElement('div');
      el.style.cssText = 'position:fixed;left:0;top:0;z-index:4;pointer-events:none;transform:translate(-50%,-100%);font:700 9px/1.05 system-ui,sans-serif;letter-spacing:.14em;text-align:center;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 7px #000';
      document.body.append(el);
    }
    const covered = !at || titleOn || yardOn || document.querySelector('dialog[open],#stage.on,#title:not(.gone)');
    el.hidden = Boolean(covered);
    if (covered) return;
    el.style.color = colour;
    if (el.dataset.text !== text) { el.dataset.text = text; el.innerHTML = text + '<br>▼'; }
    projector.set(at[0], at[1], at[2]).project(camera);
    el.style.left = ((projector.x * .5 + .5) * view.width) + 'px';
    el.style.top = ((-projector.y * .5 + .5) * view.height) + 'px';
  }
  function drawTags(state) {
    const b = state.boat, mate = state.frogPal;
    const pet = mate && (state.pets || []).find((one) => one.id === mate.petId);
    tag('finja', String(pet?.name || 'Finja').replace(/[<>&]/g, ''), '#7dff96', mate && !mate.gone && !state.sinking ? [mate.x, 24 + (mate.z || 0), mate.y] : null);
  }
  const deckBox = new T.Box3(), deckSize = new T.Vector3();
  function drawFrogs(state, dt) {
    const live = new Set();
    drawShots(state);
    for (const frog of state.frogPal ? [...(state.frogs || []), state.frogPal] : state.frogs || []) {
      live.add(frog.id);
      let b = frogBodies.get(frog.id);
      if (!b) {
        const model = globalThis.HushFrogs.build(T, frog);
        const ring = new T.Mesh(new T.RingGeometry(.78, 1, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#e8402c', transparent: true, depthWrite: false, depthTest: false, fog: false }));
        ring.renderOrder = 11; ring.visible = false;
        scene.add(model.group, model.pad, ring); b = { model, ring }; frogBodies.set(frog.id, b);
      }
      // a knocked-out pal sinks from sight
      if (frog.mood === 'dive') {
        if (b.model.group.visible && !b.dived) { b.dived = true; spray(frog.x, frog.y, 30, 90, 16); ripple(frog.x, frog.y, frog.size * 2, 1.8, .9); }
        b.model.update(dt, { ...frog, mood: 'swim', stroke: (time * 1.6) % 1, still: 0, haste: 1 }, time);
        b.model.group.position.y += frog.z || 0;
        b.model.group.visible = !frog.gone; b.model.pad.visible = false; b.ring.visible = false;
        continue;
      }
      b.dived = false; b.model.group.visible = true;
      // the ultimate: a ring of water thrown out as it whirls
      const whirl = frog.pal && frog.move === 'spin' && (frog.mood === 'strike' || frog.mood === 'fire');
      if (whirl && time > (b.whirlAt || 0)) {
        b.whirlAt = time + .2;
        ripple(frog.x, frog.y, 90 + Math.random() * 60, .8, 1); spray(frog.x, frog.y, 24, 120, 40);
      }
      b.model.update(dt, frog, time);
      // aboard: stood on the deck itself, so it rolls and lifts with the boat instead of hanging in the air
      const onDeck = !state.sinking && (frog.pal ? frog.aboard && frog.mood !== 'leap' && frog.mood !== 'swim' : frog.mood === 'ride' || frog.mood === 'board' || frog.mood === 'strike');
      if (onDeck) {
        const boat = state.boat, along = (frog.x - boat.x) * Math.cos(boat.angle) + (frog.y - boat.y) * Math.sin(boat.angle);
        skiff.group.updateMatrixWorld();
        // your finja has the open deck amidships, and is drawn small enough that no toe pokes through the planks
        if (frog.pal) {
          if (!b.span) {
            const g = b.model.group, turn = g.rotation.y;
            g.rotation.y = 0; g.updateMatrixWorld(true); deckBox.setFromObject(g).getSize(deckSize); g.rotation.y = turn;
            b.span = Math.max(deckSize.x, deckSize.z) / g.scale.x || 1;
          }
          b.model.group.scale.setScalar(Math.min(b.model.group.scale.x, 19 * boatLong / b.span));
        }
        b.model.group.position.copy(skiff.group.localToWorld(deckSpot.set((frog.pal ? -5 : clamp(along, -31, 27)) * boatLong, 3.4, 0)));
      }
      // swimming: it rides the swell, and every kick leaves a ring behind it
      if (frog.mood === 'swim') {
        b.model.group.position.y += (swellAt(frog.x, frog.y) - .55) * 3.2;
        const c = frog.still ? time * 1.4 % 1 : frog.stroke;
        const hx = Math.cos(frog.heading || 0), hz = Math.sin(frog.heading || 0), rump = frog.size * .45;
        // the kick: two feet throw water back and leave a ring each
        if (b.stroke !== undefined && c < b.stroke) {
          ripple(frog.x, frog.y, frog.size * (frog.still ? .8 : 1.7), 1.6, frog.still ? .35 : .85);
          if (!frog.still) for (const side of [-1, 1]) {
            const fx = frog.x - hx * rump - hz * side * rump * .7, fz = frog.y - hz * rump + hx * side * rump * .7;
            spray(fx, fz, frog.haste ? 16 : 9, frog.haste ? 80 : 52, 8, [-hx * 45, -hz * 45]);
            ripple(fx, fz, frog.size * .7, 1.1, .6);
          }
        }
        // and a wake of small rings behind it while it is under way
        if (!frog.still && time > (b.wakeAt || 0)) { b.wakeAt = time + .14; ripple(frog.x - hx * rump, frog.y - hz * rump, frog.size * 1.1, 1.3, frog.haste ? .55 : .35); }
        b.stroke = c;
      }
      const aimed = frog.threat && (frog.mood === 'crouch' || frog.mood === 'leap');
      b.ring.visible = aimed;
      if (aimed) { b.ring.position.set(frog.to[0], 3, frog.to[1]); b.ring.scale.setScalar((frog.size * .45 + 28) * (1 + .06 * Math.sin(time * 16))); b.ring.material.opacity = .45 + .3 * Math.sin(time * 16); }
    }
    for (const [id, b] of frogBodies) if (!live.has(id)) { scene.remove(b.model.group, b.model.pad, b.ring); b.model.dispose(); b.ring.geometry.dispose(); b.ring.material.dispose(); frogBodies.delete(id); }
  }
  function drawRadiant(state, dt) {
    const who = [];
    for (const e of state.creatures || []) if (e.radiant) who.push(e);
    for (const e of state.escort || []) if (e.radiant) who.push(e);
    while (glints.length < who.length) {
      glintMap = glintMap || glintTexture();
      const mk = (opacity) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glintMap, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity, fog: false })); s.renderOrder = 12; scene.add(s); return s; };
      glints.push({ halo: mk(.5), core: mk(.95), motes: [0, 1, 2, 3, 4].map(() => mk(.8)), ring: 0 });
    }
    glints.forEach((g, i) => {
      const e = who[i], on = Boolean(e);
      g.halo.visible = g.core.visible = on; g.motes.forEach(m => { m.visible = on; });
      if (!on) return;
      const size = clamp(e.size || 60, 40, 220), up = clamp(e.shown ?? .5, 0, 1), beat = .5 + .5 * Math.sin(time * 2.3 + i);
      const y = -3 - (1 - up) * 10;
      g.halo.position.set(e.x, y, e.y); g.halo.scale.setScalar(size * (2.6 + beat * .5)); g.halo.material.opacity = .28 + up * .2 + beat * .08;
      g.core.position.set(e.x, y + 1, e.y); g.core.scale.setScalar(size * (.5 + beat * .12)); g.core.material.opacity = .55 + up * .4;
      g.motes.forEach((m, k) => {
        const life = (time * .45 + k * .2 + i * .37) % 1, a = k * 2.4 + i, r = size * (.25 + .5 * ((k * 37 % 10) / 10));
        m.position.set(e.x + Math.cos(a + time * .3) * r, y + life * 26, e.y + Math.sin(a + time * .3) * r);
        m.scale.setScalar(3 + 5 * Math.sin(life * Math.PI)); m.material.opacity = Math.sin(life * Math.PI) * .9;
      });
      g.ring -= dt;
      if (g.ring <= 0) { g.ring = 1.1; ripple(e.x, e.y, size * .55, 2.2, .7); }
    });
  }

    // One clock for input, pose, line tip, splash crossings and the faint surface mark.
    // A swimmer kicks across the surface, banks beneath it and comes back the other way.
    let breach=null;
    function breachPose(r,b) {
      if(!r){ breach=null; return null; }
      // Beats need not be evenly spaced: find the nearest one, and a smooth count of beats for the weave.
      const ts=r.times||Array.from({length:r.beats},(_,i)=>r.first+i*r.interval);
      let beat=0; for(let i=1;i<ts.length;i++) if(Math.abs(r.time-ts[i])<Math.abs(r.time-ts[beat])) beat=i;
      const delta=r.time-ts[beat], u=2*delta/r.window;
      const gapT=delta<0?(beat>0?ts[beat]-ts[beat-1]:r.interval):(beat<ts.length-1?ts[beat+1]-ts[beat]:r.interval);
      const cycle=beat+delta/gapT, move=r.moves?.[beat]||'leap';
      const animal=speciesInfo()[r.species], size=clamp(r.size||24,16,160);
      const shell=['crab','star','slug','clam','urchin','jelly','nautilus'].includes(animal.plan) || ['crab','shell'].includes(animal.motion);
      const ray=animal.plan==='ray'||animal.motion==='ray';
      const height=shell?6+size*.06:ray?15+size*.15:24+size*.18;
      const span=shell?10:clamp(38+size*.38,45,95);
      const smooth=t=>{const a=clamp(t,0,1);return a*a*(3-2*a);};
      const blend=smooth(r.time/.76)*smooth((r.duration-r.time)/.48);
      const phase=cycle*Math.PI, left=Math.sin(phase), forward=Math.cos(phase);
      const bank=Math.sin(phase*2)*.3;
      const depth=clamp(size*.16+7,9,28);
      const distance=Math.hypot(r.x-b.x,r.y-b.y);
      const shift=Math.max(0,100-distance), side=r.y>=b.y?1:-1;
      const cx=r.x, cz=r.y+side*shift*blend;
      const arc=1-u*u, burst=Math.max(0,arc);
      const fake = r.feints?.[r.beat], fakeTime = fake ? r.time - fake : -Infinity;
      const tease = fake ? Math.max(0, 1 - (fakeTime/.42)**2) : 0;
      const away=Math.atan2(cz-b.y,cx-b.x);
      const skim=move==='run'||move==='rush';
      // A rush cuts back toward the bow, then turns short of the hull. Runs break away along the surface.
      const reach=Math.hypot(cx-b.x,cz-b.y);
      const lunge=smooth(1-Math.abs(delta)/Math.min(.86,gapT*.5));
      const cut=move==='rush' ? lunge : 0;
      const flee=(move==='run'?lunge*(40+size*.35): -cut*Math.max(0,reach-40-size*.28))*blend;
      const x=cx+left*span*blend*(1-cut)+Math.cos(away)*flee;
      const z=cz+side*left*left*18*blend*(1-cut)+Math.sin(away)*flee;
      if (fake && fakeTime >= -.32 && breach?.r===r && breach.fake !== fake && fakeTime < 0) {
        ripple(x,z,30+size*.18,.85,.74);
        spray(x,z,7,21,14);
      }
      // False starts crest just below the surface. Only a true leap ever leaves the water.
      const high=move==='dive' ? (arc>0?1-burst*depth*1.4:height*arc*.2) :
        skim ? (arc>0?burst*2:height*arc*.2) : height*arc;
      const dunk=high<0?-depth*Math.tanh(-high/depth):high;
      const y=-depth+(dunk+depth)*blend*(1-tease)+tease*(depth-3)*blend;
      const normal=Math.atan2(side*36*left*forward+side*left*16,span*forward);
      const heading=away+(move==='rush'?Math.PI:0);
      const yaw=normal+Math.atan2(Math.sin(heading-normal),Math.cos(heading-normal))*(skim?lunge:0);
      const tilt=(move==='dive'?-.38:skim?.08:1)*Math.atan2(-4*u*height/r.window,span*Math.PI/r.interval)*(shell?.1:ray?.43:.82)*smooth((1.48-Math.abs(u))/.55);
      const angle=r.angle+Math.atan2(Math.sin(yaw-r.angle),Math.cos(yaw-r.angle))*blend;
      const airborne=Math.abs(u)<=1;
      if(breach?.r===r && airborne!==breach.airborne){
        const count=Math.round(7+size*.13)*(airborne?1:2)*(move==='leap'?1:1.6);
        spray(x,z,count,airborne?30:45,Math.max(6,size*.16),[Math.cos(angle)*18,Math.sin(angle)*18]);
        ripple(x,z,18+size*.26,1.05,.83);
      }
      if(breach?.r===r && delta>-.64 && breach.delta<=-.64)ripple(x,z,15+size*.18,.7,.5);
      if(skim&&airborne&&Math.random()<.5)spray(x,z,4,32,Math.max(5,size*.16),[-Math.cos(heading)*26,-Math.sin(heading)*26]);
      return breach={r,x,y,z,cx,cz,delta,angle,tilt,fake:fakeTime>=-.32?fake:null,bank:(bank+burst*(move==="dive"?.66:0))*blend,airborne,blend,shell,move,beat,away};
    }
    function poseBody(group,pose,ox=0,oy=0,oz=0,crab=false) {
      group.position.set(pose.x-ox,pose.y-oy,pose.z-oz);
      group.rotation.set(pose.bank,-pose.angle-(crab?Math.PI/2:0),pose.tilt,'YZX');
    }
    // What the fight feels like this instant: how close the fish's move is, and the echo of the last pull (bit or missed).
    function reelFeel(r) {
      const ts = r.times || [r.first], at = ts[Math.min(r.beat, ts.length - 1)] ?? 0;
      const answered = r.hits.length > r.beat;
      const near = answered ? 0 : clamp(1 - Math.abs(r.time - at) / .6, 0, 1);
      const since = r.time - r.feedbackAt, grade = r.hits.at(-1), echo = since >= 0 && since < .7 ? Math.sin(Math.min(1, since / .09) * Math.PI / 2) * (1 - since / .7) : 0;
      return { near, since, grade, yank: grade && grade !== 'miss' ? echo : 0, slip: grade === 'miss' ? echo : 0 };
    }

    // The focus round a fight, shared by the catch and the harpoon: the sea falls dark, one ring fills, nothing is counted.
    // o: x, y, radius (screen), fill 0..1, pop 0..1 (just gained), shudder (px), dark 0..1, color, grade, pulse 0..1,
    //    approach 0..1 (a second ring closing on the first: press as they meet), hot (press now), done ('won' | 'lost' | null), burst 0..1
    function drawFocus(o) {
      const g = overlay, R = o.radius * (1 + .12 * (o.pop || 0)), x = o.x + (o.shudder ? Math.sin(time * 61) * o.shudder : 0), y = o.y;
      g.save();
      const shade = g.createRadialGradient(x, y, R * 1.25, x, y, Math.max(view.width, view.height) * .72);
      shade.addColorStop(0, 'rgba(4,20,26,0)'); shade.addColorStop(1, 'rgba(4,20,26,' + (.62 * (o.dark ?? 1)).toFixed(3) + ')');
      g.fillStyle = shade; g.fillRect(0, 0, view.width, view.height);
      g.lineCap = 'round';
      g.lineWidth = 9; g.strokeStyle = 'rgba(6,26,32,.55)'; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
      g.lineWidth = 2; g.strokeStyle = 'rgba(246,252,240,.35)'; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
      const fill = clamp(o.fill, 0, 1);
      if (fill > .001) {
        g.lineWidth = 7 + 3 * (o.pop || 0); g.strokeStyle = o.color || '#ffd66b'; g.shadowColor = o.color || '#ffd66b'; g.shadowBlur = 8 + 18 * (o.pop || 0);
        g.beginPath(); g.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * fill); g.stroke();
        const end = -Math.PI / 2 + TAU * fill; g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(x + Math.cos(end) * R, y + Math.sin(end) * R, 4.5 + 2 * (o.pop || 0), 0, TAU); g.fill();
        g.shadowBlur = 0;
      }
      // The time left, a thin arc running down inside.
      if (o.time !== undefined && o.time !== null) {
        g.lineWidth = 3; g.strokeStyle = o.time < .3 ? '#ff9a80' : 'rgba(246,252,240,.8)';
        g.beginPath(); g.arc(x, y, R - 12, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.time, 0, 1)); g.stroke();
      }
      if (o.approach !== undefined && o.approach !== null) {
        g.lineWidth = o.hot ? 4 : 2; g.strokeStyle = o.hot ? '#fff3bd' : 'rgba(246,252,240,' + (.25 + .6 * o.approach) + ')';
        g.beginPath(); g.arc(x, y, R + 6 + (1 - o.approach) * R * 1.3, 0, TAU); g.stroke();
      }
      // Sparks fly off the ring when it gains.
      if (o.pop > .02) {
        g.strokeStyle = 'rgba(255,235,170,' + o.pop.toFixed(2) + ')'; g.lineWidth = 2.5;
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .3, r0 = R + 8 + (1 - o.pop) * 38, r1 = r0 + 6 + 12 * o.pop; g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); }
      }
      if (o.done) {
        const k = o.burst || 0;
        g.globalAlpha = 1 - k; g.lineWidth = 6; g.strokeStyle = o.done === 'won' ? '#fff0b0' : '#ff9a80';
        g.beginPath(); g.arc(x, y, R * (o.done === 'won' ? 1 + k * 1.6 : 1 - k * .5), 0, TAU); g.stroke(); g.globalAlpha = 1;
      }
      // One cue at the animal. A solid gold mouse opens the input window. A
      // feint breaks the ring, and a scored beat leaves a check, star or cross.
      const grade=o.done ? (o.done==='won'?'good':'miss') : o.grade;
      if(o.bluff&&!grade){
        g.strokeStyle='#adc9c6';g.lineWidth=2;g.setLineDash([4,8]);g.beginPath();g.arc(x,y,R+5,0,TAU);g.stroke();g.setLineDash([]);
      }
      if(o.hot||grade||o.bluff){
        const py=y+R+45>view.height-74?y-R-27:y+R+27;
        g.translate(x,py);
        const gold=grade==='perfect'||o.hot;
        g.fillStyle=gold?'#ffdc70':grade==='miss'?'#ff9279':grade?'#d0ffed':'#acc5ca';
        g.shadowColor=gold?'#ffe299':'#022637';g.shadowBlur=gold?16:6;
        g.beginPath();g.arc(0,0,gold?17:14,0,TAU);g.fill();g.shadowBlur=0;
        g.strokeStyle=g.fillStyle='#102d36';g.lineWidth=2.6;g.beginPath();
        if(grade==='miss'){g.moveTo(-5,-5);g.lineTo(5,5);g.moveTo(5,-5);g.lineTo(-5,5)}
        else if(grade==='perfect'){
          for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?5:11;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
          g.fill();
        } else if(grade){g.moveTo(-6,0);g.lineTo(-1,5);g.lineTo(7,-5)}
        else if(o.bluff){g.moveTo(-3,-5);g.lineTo(-3,5);g.moveTo(3,-5);g.lineTo(3,5)}
        else{
          g.lineWidth=2;g.roundRect(-6.5,-10,13,20,6.5);g.moveTo(0,-10);g.lineTo(0,-1);g.moveTo(-6,-1);g.lineTo(6,-1);
          g.fillRect(-5,-6,5,5);
        }
        g.stroke();
      }
      g.restore();
    }

    let reelShown = 0, reelKey = null, reelHits = 0, haulShown = 0;
    function drawHaulRing(state) {
      const h = state.haul;
      if (!h) { haulShown = 0; return; }
      haulShown += (clamp(h.mash / Math.max(1, h.need), 0, 1) - haulShown) * .25;
      projector.set(h.x, 6, h.y).project(camera);
      const x = (projector.x * .5 + .5) * view.width, y = (-projector.y * .5 + .5) * view.height;
      const radius = clamp(Math.min(view.width, view.height) * .14, 66, 128);
      const over = h.done !== null && h.done !== undefined, held = over ? h.t - h.done : 0;
      const to = h.at - h.t, hot = !over && Math.abs(to) <= h.window / 2, since = h.t - h.gradeAt;
      const verdict = over && held > .3 ? (h.verdict ? 'won' : 'lost') : null;
      drawFocus({ x, y, radius, fill: haulShown, pop: haulPop, shudder: h.grade === 'miss' && since < .3 ? 5 : haulPop * 3,
        dark: clamp(h.t / .4, 0, 1), color: haulShown >= .99 ? '#ffe27a' : '#ff9a5c',
        approach: !over && to < .9 ? clamp(1 - to / .9, 0, 1) : null, hot, pulse: hot ? 1 : .5 + .5 * Math.sin(time * 6),
        grade:since>=0 && since<.43 ? h.grade : null,
        done: verdict, burst: verdict ? clamp((held - .3) / .5, 0, 1) : 0 });
      // One notch for each iron wanted, one red mark for each beat lost.
      overlay.save();
      for (let i = 0; i < h.need; i++) {
        const a = -Math.PI / 2 + (i - (h.need - 1) / 2) * .2;
        overlay.fillStyle = i < h.mash ? '#ffe27a' : 'rgba(246,252,240,.3)';
        overlay.beginPath(); overlay.arc(x + Math.cos(a) * (radius + 18), y + Math.sin(a) * (radius + 18), 4.5, 0, TAU); overlay.fill();
      }
      for (let i = 0; i < h.maxSlips; i++) {
        overlay.fillStyle = i < h.slips ? '#ff8a70' : 'rgba(6,26,32,.6)';
        overlay.fillRect(x - h.maxSlips * 9 + i * 18 + 3, y - 4, 12, 4);
      }
      overlay.restore();
    }
    // A marker over every egg in the water, held at the rim of the screen when it lies outside it.
    function drawEggMarks(state) {
      if (yardOn || state.reel || state.haul || state.sinking) return;
      const g = overlay, b = state.boat;
      for (const e of state.eggSites || []) {
        projector.set(e.x, 18, e.y).project(camera);
        const px = (projector.x * .5 + .5) * view.width, py = (-projector.y * .5 + .5) * view.height;
        // Only when the boat is close: further off it is for the eye to find, a glow on the bed.
        if (Math.hypot(e.x - b.x, e.y - b.y) > 430) continue;
        const x = clamp(px, 70, view.width - 150), y = clamp(py - 34, 110, view.height - 120), away = x !== px || y !== py - 34;
        const color = EGG_HUES[e.tier] || EGG_HUES[0], bob = Math.sin(time * 3.2) * 4, far = Math.round(Math.hypot(e.x - b.x, e.y - b.y));
        g.save(); g.translate(x, y + bob);
        g.fillStyle = 'rgba(6,26,32,.72)'; g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fill();
        g.strokeStyle = color; g.lineWidth = 2; g.stroke();
        g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 10; g.beginPath(); g.ellipse(0, 1, 7.5, 10, 0, 0, TAU); g.fill(); g.shadowBlur = 0;
        g.font = '600 11px "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif'; g.textAlign = 'center'; g.fillStyle = '#f6f1dc'; g.shadowColor = '#04161f'; g.shadowBlur = 4;
        if(far<300){
          g.strokeStyle='#fff1c9';g.lineWidth=2;g.beginPath();g.moveTo(0,22);g.lineTo(0,32);g.arc(-4,32,4,0,Math.PI);g.lineTo(-8,29);g.stroke();
        }
        g.restore();
      }
    }

    function drawReelRing(state) {
      const r=state.reel;
      if(!r||!breach)return;
      const p=breach, f=reelFeel(r);
      if(reelKey!==r){reelKey=r;reelShown=0;reelHits=0;}
      if(r.hits.length>reelHits){
        reelHits=r.hits.length;
        if(f.grade!=='miss'){ shake=Math.max(shake,1.4+.5*r.clean+(f.grade==='perfect'?1:0)); spray(p.x,p.z,14+r.clean*4,1.1+.15*r.clean,20,0); ripple(p.x,p.z,40+r.clean*8,1.4,.95); }
        else { shake=Math.max(shake,1); ripple(p.x,p.z,30,1,.7); }
      }
      const goal=clamp(r.clean/Math.max(1,r.need),0,1);
      reelShown+=(goal-reelShown)*.16;
      projector.set(p.x,Math.max(0,p.y),p.z).project(camera);
      const mx=(projector.x*.5+.5)*view.width, my=(-projector.y*.5+.5)*view.height;
      const last=(r.times||[]).at(-1)??r.duration, waiting=r.time>last+r.window/2, landed=r.clean>=r.need;
      const ts=r.times||[r.first], at=ts[Math.min(r.beat,ts.length-1)], answered=r.hits.length>r.beat, to=at-r.time;
      const hot=!answered&&!waiting&&Math.abs(to)<=r.window/2;
      // The held breath: the ring shudders three times, then says which way it went.
      const held=waiting?r.time-(last+r.window/2):0, verdict=waiting&&held>1.05?(landed?'won':'lost'):null;
      const jolt=waiting&&!verdict?Math.max(0,Math.sin(held*TAU/.36))**6*7:0;
      const radius=clamp(Math.min(view.width,view.height)*(r.simple ? .052 : .072),30,62);
      const feint=r.feints?.[r.beat], bluff=feint && Math.abs(r.time-feint)<.46;
      drawFocus({ x:mx, y:my, radius, fill:reelShown, pop:f.yank,
        shudder:jolt+(f.slip*5), dark:clamp(r.time/.5,0,1)*(r.simple ? .36 : .7), color:landed?'#ffe27a':'#ffc46b',
        approach:!answered&&!waiting&&!bluff&&(r.simple?hot:to<.9)?(r.simple?1:clamp(1-to/.9,0,1)):null, hot, pulse:hot?1:.5+.5*Math.sin(time*6),
        bluff:!answered&&bluff, grade:f.since>=0&&f.since<.45?f.grade:null,
        done:verdict, burst:verdict?clamp((held-1.05)/.4,0,1):0 });
    }

    // Shop pictures are photographs of the real models: a hull is dressed, stood on a small lit stage and shot once.
    const shots = new Map(), shotQueue = [];
    for (const [id, url] of Object.entries(globalThis.HushGallery || {})) shots.set('animal:' + id, url);
    const shotStage = new T.Scene();
    shotStage.add(new T.HemisphereLight('#fff6e4', '#41566e', 1.7));
    { const key = new T.DirectionalLight('#fff0d0', 2.6); key.position.set(-2, 5, 3); shotStage.add(key); const rim = new T.DirectionalLight('#8fd0ff', 1.1); rim.position.set(3, 2, -4); shotStage.add(rim); }
    function snapshot(stage, eye, w, h) {
      const target = new T.WebGLRenderTarget(w, h);
      const was = renderer.getRenderTarget(), color = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(target); renderer.setClearColor('#000000', 0); renderer.clear(); renderer.render(stage, eye);
      const raw = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, raw);
      renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); target.dispose();
      const shot = document.createElement('canvas'); shot.width = w; shot.height = h;
      const sg = shot.getContext('2d'), image = sg.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const from = ((h - 1 - y) * w + x) * 4, to = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) image.data[to + c] = Math.round(255 * Math.pow(raw[from + c] / 255, 1 / 2.2));
        image.data[to + 3] = raw[from + 3];
      }
      sg.putImageData(image, 0, 0);
      return shot;
    }
    function frameOn(root, eye, dir, fill = .8) {
      const box = new T.Box3(), one = new T.Box3();
      const walk = (o) => { if (!o.visible) return; if (o.isMesh && o.geometry && !(o.material?.transparent && !o.material.map)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); one.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (isFinite(one.min.x) && isFinite(one.max.x)) box.union(one); } o.children.forEach(walk); };
      root.updateMatrixWorld(true); walk(root);
      const mid = box.getCenter(new T.Vector3()), far = box.getSize(new T.Vector3()).length() * .5;
      eye.position.copy(mid).add(dir.clone().normalize().multiplyScalar(far / Math.tan(eye.fov * .5 * Math.PI / 180) * fill));
      eye.lookAt(mid); eye.near = Math.max(.1, far * .05); eye.far = far * 12; eye.updateProjectionMatrix();
    }
    function shootBoat(id, state) {
      const held = tryBoat, g = skiff.group, parent = g.parent;
      const keep = [g.position.clone(), g.quaternion.clone(), g.scale.clone()], hidden = [];
      tryBoat = id; dressBoat(state);
      g.traverse(o => { if (o.isMesh && o.visible && o.material?.transparent && !o.material.map) { o.visible = false; hidden.push(o); } });
      shotStage.add(g); g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.setScalar(1);
      const eye = new T.PerspectiveCamera(24, 384 / 264, 1, 4000);
      frameOn(g, eye, new T.Vector3(.9, .62, 1.6), .5);
      const shot = snapshot(shotStage, eye, 384, 264);
      parent.add(g); g.position.copy(keep[0]); g.quaternion.copy(keep[1]); g.scale.copy(keep[2]);
      hidden.forEach(o => { o.visible = true; });
      tryBoat = held; dressBoat(state);
      return shot.toDataURL('image/png');
    }
    // An animal is photographed the way the game shows it: from above and a little to the side, mid-stroke.
    function shootAnimal(id) {
      if (globalThis.HushBosses?.has(id)) return portrait(id);
      const body = bodyOf({ species: id, phase: 1.3, id: 'shot-' + id });
      if (!body) return null;
      const g = body.group, keep = g.parent;
      g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(60);
      body.fade?.(1);
      body.update(.016, { pace: 34, turn: .5, size: 60, time: 2.1 });
      body.update(.016, { pace: 34, turn: .5, size: 60, time: 2.12 });
      shotStage.add(g);
      const eye = new T.PerspectiveCamera(22, 320 / 220, 1, 4000);
      frameOn(g, eye, new T.Vector3(.5, 1.05, .95), .78);
      const shot = snapshot(shotStage, eye, 320, 220);
      shotStage.remove(g); if (keep) keep.add(g);
      body.dispose?.();
      return shot.toDataURL('image/png');
    }
    // What has just come up is shown as itself: the same body as in the sea, turning and swimming in the card.
    const liveStage = new T.Scene();
    liveStage.add(new T.HemisphereLight('#fff6e4', '#41566e', 1.9));
    { const key = new T.DirectionalLight('#fff0d0', 2.4); key.position.set(-2, 5, 3); liveStage.add(key); const rim = new T.DirectionalLight('#8fd0ff', 1.2); rim.position.set(3, 2, -4); liveStage.add(rim); }
    let live = null;
    function dropLive() { if (!live?.body) return; liveStage.remove(live.body.group); live.body.dispose?.(); live.body = null; live.id = null; }
    function drawLive(dt) {
      if (typeof document === 'undefined' || !document.querySelector) return;
      const node = document.querySelector('#hud-result:not([hidden]) [data-live]');
      if (!node) { dropLive(); return; }
      const id = node.dataset.live;
      if (globalThis.HushBosses?.has(id)) return;
      if (!live) {
        const gl = new T.WebGLRenderer({ alpha: true, antialias: true });
        gl.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1)); gl.setSize(380, 280, false);
        live = { gl, eye: new T.PerspectiveCamera(22, 380 / 280, 1, 4000), t: 0, id: null, body: null };
      }
      if (live.id !== id) {
        dropLive();
        const body = bodyOf({ species: id, phase: 1.3, id: 'live-' + id });
        if (!body) return;
        body.group.position.set(0, 0, 0); body.group.scale.setScalar(60); body.fade?.(1);
        body.update(.016, { pace: 40, turn: 0, size: 60, time });
        liveStage.add(body.group);
        frameOn(body.group, live.eye, new T.Vector3(.35, .95, 1), .94);
        live.id = id; live.body = body; live.t = 0;
      }
      live.t += dt;
      live.body.update(dt, { pace: 46, turn: Math.sin(live.t * 1.7) * .6, size: 60, time });
      live.body.group.rotation.y = -.5 + Math.sin(live.t * .7) * .55;
      live.gl.render(liveStage, live.eye);
      if (live.gl.domElement.parentNode !== node) { node.appendChild(live.gl.domElement); node.classList.add('on'); }
    }
    // The thing picked in the yard is put on him, or on the boat, for as long as it is looked at.
    let tryOn = null;
    globalThis.HushTry = (key) => { tryOn = key || null; };
    function triedState(state) {
      if (!tryOn || !yardOn) return state;
      const [kind, id, n] = tryOn.split(':');
      if (kind === 'arm') return { ...state, armId: id, tool: 'gun' };
      if (kind === 'gear' && id === 'cannon') return { ...state, gear: { ...state.gear, cannon: Number(n) || 1 } };
      if (kind === 'forge') {
        const item = (globalThis.HushWorld?.forge || []).find(x => x.id === id);
        if (item) return { ...state, worn: { ...state.worn, [item.slot]: id }, tool: item.slot === 'rod' ? 'rod' : state.tool };
      }
      return state;
    }
    let shotAt = 0;
    function developShot(state) {
      const key = shotQueue.shift();
      if (!key || shots.has(key)) return;
      let url = null;
      try { const [kind, id] = key.split(':'); if (kind === 'boat' && globalThis.HushBoats?.byId[id]) url = shootBoat(id, state); else if (kind === 'animal') url = shootAnimal(id); }
      catch (error) { console.warn('shot', key, error); }
      // (An animal whose colours are still loading is tried again, not given up on.)
      if (!url && key.startsWith('animal:') && (developShot.tries[key] = (developShot.tries[key] || 0) + 1) < 60) { shotQueue.push(key); return; }
      shots.set(key, url);
      if (url && typeof document !== 'undefined') document.querySelectorAll('[data-shot="' + key + '"]').forEach(node => { if (node.tagName === 'IMG') node.src = url; else { node.style.background = 'url(' + url + ') center / contain no-repeat'; node.dataset.on = '1'; } });
    }
    developShot.tries = {};
    globalThis.HushShot = (key) => { if (shots.has(key)) return shots.get(key); if (!shotQueue.includes(key)) shotQueue.push(key); return null; };
    globalThis.HushTryBoat = (id) => { tryBoat = id || null; };

    // What the Lamplighter is doing: one pose a frame, picked from the game state (hero3d.js cross-fades them).
    let dashAt = -9;
    const beamShape = new T.CylinderGeometry(5, 15, 520, 20, 1, true).translate(0, 260, 0);
    const beamSkin = (opacity) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uGlow: { value: opacity } },
      vertexShader: `varying float vUp; varying float vSide;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vUp = uv.y; vec3 w = (modelMatrix * vec4(position, 1.)).xyz; vSide = abs(dot(normalize(normal.xz), normalize(cameraPosition.xz - w.xz))); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vUp; varying float vSide; uniform float uGlow;
        void main() { float a = uGlow * pow(vSide, 2.5) * (1. - smoothstep(.05, .75, vUp)); gl_FragColor = vec4(1., .85, .54, a); }` });
    const beams = [];
    function keepBeams(state, world) {
      const list = world?.lampList?.() || [], b = state.boat;
      const near = list.filter(l => Math.hypot(l.x - b.x, l.y - b.y) < 2600).slice(-4);
      while (beams.length < near.length) { const m = new T.Mesh(beamShape, beamSkin(.16)); m.frustumCulled = false; scene.add(m); beams.push(m); }
      beams.forEach((m, i) => {
        const l = near[i];
        m.visible = Boolean(l);
        if (!l) return;
        const lit = l.n < state.lamps;
        m.position.set(l.x, -6, l.y);
        m.scale.setScalar(lit ? .5 : 1);
        m.material.uniforms.uGlow.value = (lit ? .2 : .3) + .06 * Math.sin(time * 1.6 + l.n);
      });
    }
    // What a lamp leaves behind: paper lanterns adrift on warm water round it, and one more moored off home for each.
    let drift = null;
    function keepLanterns(state, world) {
      if (!drift) {
        const body = new T.InstancedMesh(new T.CylinderGeometry(5, 3.6, 7, 6), new T.MeshBasicMaterial({ color: '#ffd486', fog: false }), 220);
        const cap = new T.InstancedMesh(new T.CylinderGeometry(1.8, 2.2, 1.6, 6), new T.MeshLambertMaterial({ color: '#8a3024' }), 220);
        const soft = document.createElement('canvas'); soft.width = soft.height = 64; const sg = soft.getContext('2d'), fade = sg.createRadialGradient(32, 32, 0, 32, 32, 32); fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(.45, 'rgba(255,255,255,.35)'); fade.addColorStop(1, 'rgba(255,255,255,0)'); sg.fillStyle = fade; sg.fillRect(0, 0, 64, 64);
        const halo = new T.InstancedMesh(new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(soft), color: '#ffab48', transparent: true, opacity: .34, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 440);
        for (const m of [body, cap, halo]) { m.frustumCulled = false; scene.add(m); }
        drift = { body, cap, halo, at: new T.Object3D() };
      }
      const b = state.boat, list = world?.lampList?.() || [], at = drift.at;
      let n = 0, h = 0;
      const put = (x, z, k) => {
        if (n >= 220) return;
        const y = 3.4 + Math.sin(time * 1.3 + k * 2.1) * 1.1;
        at.rotation.set(Math.sin(time + k) * .08, k, Math.cos(time * .8 + k) * .08);
        at.position.set(x, y, z); at.scale.setScalar(1); at.updateMatrix(); drift.body.setMatrixAt(n, at.matrix);
        at.position.y = y + 3.6; at.updateMatrix(); drift.cap.setMatrixAt(n++, at.matrix);
        at.rotation.set(0, 0, 0); at.position.set(x, 1.2, z); at.scale.setScalar(24 + 3 * Math.sin(time * 2 + k)); at.updateMatrix(); drift.halo.setMatrixAt(h++, at.matrix);
      };
      for (const l of list) {
        if (l.n >= state.lamps || Math.hypot(l.x - b.x, l.y - b.y) > 1500) continue;
        for (let i = 0; i < 12; i++) { const a = i * 2.4 + l.n + time * .03, r = 60 + (i * 47) % 170; put(l.x + Math.cos(a) * r, l.y + Math.sin(a) * r, i + l.n * 13); }
        at.rotation.set(0, 0, 0); at.position.set(l.x, .9, l.y); at.scale.setScalar(210); at.updateMatrix(); drift.halo.setMatrixAt(h++, at.matrix);
      }
      const home = state.port;
      if (home && Math.hypot(home.x - b.x, home.y - b.y) < 1500) for (let i = 0; i < state.lamps; i++) { const a = i * .52, r = 130 + i * 3.2; put(home.x + Math.cos(a) * r, home.y + Math.sin(a) * r, i); }
      drift.body.count = drift.cap.count = n; drift.halo.count = h;
      for (const m of [drift.body, drift.cap, drift.halo]) m.instanceMatrix.needsUpdate = true;
    }
    const recoil = { x: 0, z: 0, at: 0 };
    let gunBoat = { x: 0, y: 0, angle: 0 }, loadShell = null;
    // Loading is seen: a fat brass round tumbles down into the breech (or into his hands), and it shuts with a clack.
    function drawReload(state, b) {
      if (!loadShell) {
        loadShell = new T.Group();
        const brass = new T.Mesh(new T.CylinderGeometry(2.3, 2.3, 7, 8), new T.MeshLambertMaterial({ color: '#e0a83a', emissive: '#5a3a08' }));
        const head = new T.Mesh(new T.ConeGeometry(2.3, 4, 8), new T.MeshLambertMaterial({ color: '#8d969a' }));
        head.position.y = 5.5; loadShell.add(brass, head); scene.add(loadShell);
      }
      const hero = skiff.crew.hero, hand = state.tool === 'gun' && armModelNow && hero;
      const cls = hand && globalThis.HushWorld.arms.find(a => a.id === (state.armId || 'reedpop'))?.cls;
      const secs = hand ? globalThis.HushWorld.armClasses[cls]?.reload || 1 : 1;
      const k = hand ? (armShot ? clamp((time - armShot.at) / secs, 0, 1) : 1) : clamp(state.reload ?? 1, 0, 1);
      const q = Math.max(0, 1 - (performance.now() - recoil.at) / 220);
      launcher.scale.set(1 - q * .28, 1 + q * .14, 1 + q * .14);
      loadShell.visible = k > .25 && k < .98 && (hand || Boolean(state.gear.cannon));
      if (loadShell.visible) {
        const u = (k - .25) / .73, fall = 1 - u * u;
        if (hand) hero.hold.getWorldPosition(loadShell.position); else launcher.getWorldPosition(loadShell.position);
        loadShell.position.y += 4 + fall * 26;
        loadShell.rotation.set(fall * 5, 0, fall * 3);
      }
    }
    let armKick = null, armPlain = true, armShot = null, armModelNow = null, heroHeld = 1, landSplash = 0;
    // A catch: seconds fighting it at the surface, seconds in the air, and how long each way of catching it takes.
    // A frog in the hands: held up, legs going, and a card to say who it is.
    function frogCaught(e) {
      if (cheer?.model) { scene.remove(cheer.model.group); cheer.model.dispose(); }
      const frog = globalThis.HushFrogs.build(T, e.frog), group = new T.Group(), holder = new T.Group();
      const pose = { ...e.frog, x: 0, y: 0, z: 0, mood: 'caught', t: 1, dur: 1, heading: -Math.PI / 2, from: [0, 0], hp: 2, maxHp: 2 };
      frog.update(.016, pose, time);
      new T.Box3().setFromObject(frog.group).getSize(deckSize);
      holder.scale.setScalar(1 / (Math.max(deckSize.x, deckSize.y, deckSize.z) || 1));
      holder.add(frog.group); group.add(holder); scene.add(group);
      cheer = { at: time + HOOK + FLY + CATCHES.snatch, kind: 'snatch', extra: CATCHES.snatch, side: 1, from: { x: e.x, y: e.y }, started: time, size: 40, big: false, life: 3.6, long: 34,
        model: { group, update: (dt) => frog.update(dt, pose, time), dispose: () => frog.dispose() } };
      shake = Math.max(shake, 3); spray(e.x, e.y, 30, 100, 22); ripple(e.x, e.y, 90, 1.6, 1);
      document.getElementById('hud-frogcard')?.remove();
      const card = document.createElement('div');
      card.id = 'hud-frogcard';
      const name = String(e.name || 'Frog').replace(/[<>&]/g, '');
      card.style.cssText = 'position:fixed;left:50%;top:16%;z-index:40;pointer-events:none;text-align:center;padding:18px 34px 16px;border-radius:18px;background:rgba(10,28,24,.93);border:2px solid #7dff96;color:#f4f6e8;font-family:"Century Gothic",Avenir,sans-serif;box-shadow:0 18px 60px rgba(0,0,0,.5);transform:translateX(-50%) scale(.4);opacity:0;transition:transform .45s cubic-bezier(.2,1.6,.35,1),opacity .25s';
      card.innerHTML = '<div style="letter-spacing:.3em;font-size:13px;color:#7dff96">' + (e.rarity ? 'A GIFT · ' + e.rarity.toUpperCase() : 'CAUGHT!') + '</div>'
        + '<img alt="" style="width:150px;height:150px;object-fit:contain" src="' + globalThis.HushFrogs.portrait(window.THREE, e.frog.breed) + '">'
        + '<div style="font-size:24px;letter-spacing:.1em;text-transform:uppercase">' + name + '</div>'
        + '<div style="opacity:.75;font-size:13px">' + (e.school || '') + (e.frog.fancy ? ' · very fancy' : '') + '</div>'
        + '<div style="margin-top:9px;font-size:13px">' + (e.joined ? 'Joins your frogs' : 'No room for another pal') + (e.crowns ? ' · +' + e.crowns + ' crowns' : '') + '</div>';
      document.body.appendChild(card);
      requestAnimationFrame(() => requestAnimationFrame(() => { card.style.transform = 'translateX(-50%) scale(1)'; card.style.opacity = '1'; }));
      setTimeout(() => { card.style.opacity = '0'; }, 3400);
      setTimeout(() => card.remove(), 3900);
    }
    const HOOK = .5, FLY = .6, CATCHES = { snatch: .16, fumble: .55, juggle: 1, bonk: .7, wide: .3, heave: .45 };
    const armFlying = new Map(), armBursts = [], liveShots = new Set();
    function releaseBurst(burst) {
      scene.remove(burst.group);
      pools.bursts.release(burst.poolKey, burst, time);
    }
    // Short reactions for special catches.
    const pops = [], freePops = [];
    const pick = list => list[Math.floor(Math.random() * list.length)];
    function pop(text, color, x, y, z, big = 1) {
      const p = pops.length === 10 ? pops.shift() : freePops.pop() || {};
      p.text = text; p.color = color; p.x = x; p.y = y; p.z = z;
      p.big = big; p.at = time; p.tilt = (Math.random() - .5) * .5;
      pops.push(p);
    }
    // A bar over every pirate hull that has been hit: how much of her is left.
    function drawHulls(state) {
      const g = overlay, kinds = speciesInfo();
      for (const e of state.creatures) {
        const hurt = e.maxHp && e.hp < e.maxHp && (kinds[e.species]?.hostile || e.enemy);
        if (e.spent || e.visible === false || e.hp <= 0 || !(hurt || e.poison || e.enemy)) continue;
        projector.set(e.x, Math.max(46, (e.size || 100) * .55), e.y).project(camera);
        if (projector.z > 1 || Math.abs(projector.x) > 1.1 || Math.abs(projector.y) > 1.1) continue;
        const wide = clamp((e.size || 100) * .5, 34, 92), x = (projector.x * .5 + .5) * view.width - wide / 2, y = (-projector.y * .5 + .5) * view.height;
        g.save();
        g.fillStyle = 'rgba(8,16,22,.75)'; g.fillRect(x - 2, y - 2, wide + 4, 9);
        g.fillStyle = '#e8563c'; g.fillRect(x, y, wide * clamp(e.hp / e.maxHp, 0, 1), 5);
        if (e.poison) {
          g.font = '700 11px "Century Gothic",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#8dff5a'; g.strokeStyle = 'rgba(8,16,22,.85)'; g.lineWidth = 3;
          g.strokeText('POISONED', x + wide / 2, y - 6); g.fillText('POISONED', x + wide / 2, y - 6);
          for (let k = 0; k < 4; k++) { const rise = (time * .8 + k * .25) % 1; g.globalAlpha = 1 - rise; g.beginPath(); g.arc(x + wide * (.15 + .23 * k), y + 18 - rise * 26, 2.5 + k % 2, 0, 6.3); g.fill(); }
        }
        g.restore();
      }
    }
    function drawPops() {
      const g = overlay;
      // A haul: chevrons show which way to row against the animal; they turn gold while you do.
      const haul = handlers?.haul;
      if (haul?.pull) {
        const at = handlers.at, ax = -haul.pull[0], ay = -haul.pull[1], far = Math.hypot(ax, ay) || 1, on = (haul.lean || 0) > .25;
        const spot = (d) => { projector.set(at.x + ax / far * d, 14, at.y + ay / far * d).project(camera); return [(projector.x * .5 + .5) * view.width, (-projector.y * .5 + .5) * view.height]; };
        const [x0, y0] = spot(52), [x1, y1] = spot(92), turn = Math.atan2(y1 - y0, x1 - x0);
        g.save(); g.translate(x1, y1); g.rotate(turn); g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 0; i < 3; i++) {
          const x = -i * 13 + (time * 26 % 13);
          g.beginPath(); g.moveTo(x - 7, -10); g.lineTo(x + 3, 0); g.lineTo(x - 7, 10);
          g.lineWidth = 8; g.strokeStyle = 'rgba(8,24,30,.6)'; g.stroke(); g.lineWidth = 4; g.strokeStyle = on ? '#ffd456' : '#f4efe0'; g.stroke();
        }
        g.restore();
      }
      // A held cast: a ring round the Lamplighter closes as the rod loads.
      const load = globalThis.__charge || 0;
      if (load > .02 && handlers) {
        const at = handlers.at; projector.set(at.x, 16, at.y).project(camera);
        const x = (projector.x * .5 + .5) * view.width, y = (-projector.y * .5 + .5) * view.height;
        g.save(); g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(8,24,30,.55)'; g.beginPath(); g.arc(x, y, 34, 0, TAU); g.stroke();
        g.lineWidth = 3.5; g.strokeStyle = load >= .99 ? '#ffd456' : '#f4efe0'; g.beginPath(); g.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, load)); g.stroke(); g.restore();
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i], age = (time - p.at) / .75;
        if (age >= 1) { freePops.push(p); pops.splice(i, 1); continue; }
        projector.set(p.x, p.y, p.z).project(camera);
        const s = (age < .2 ? .6 + age * 3 : 1.2 - (age - .2) * .25) * p.big;
        g.save(); g.translate((projector.x * .5 + .5) * view.width, (-projector.y * .5 + .5) * view.height - 20 - age * 26); g.rotate(p.tilt); g.scale(s, s);
        g.globalAlpha = age > .65 ? (1 - age) / .35 : 1; g.textAlign = 'center'; g.font = '700 22px "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif';
        g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(8,24,30,.9)'; g.strokeText(p.text, 0, 0); g.fillStyle = p.color; g.fillText(p.text, 0, 0); g.restore();
      }
    }
    // A boxing glove on a spring, and a ray of light: what two of the families really fire.
    const isLaser = row => row.cls === 'rifle' && /spark|shock|void|glow|frost/.test(row.effect);
    function gloveShot() {
      const group = new T.Group(), red = new T.MeshLambertMaterial({ color: '#d8342c', flatShading: true }), white = new T.MeshLambertMaterial({ color: '#f4ead2', flatShading: true }), steel = new T.LineBasicMaterial({ color: '#e8e8e0' });
      const fist = new T.Mesh(new T.SphereGeometry(8, 10, 8), red); fist.scale.set(1.15, .9, 1); const thumb = new T.Mesh(new T.SphereGeometry(3.6, 8, 6), red); thumb.position.set(1, 0, 7);
      const cuff = new T.Mesh(new T.CylinderGeometry(5, 5, 5, 9), white); cuff.rotation.z = Math.PI / 2; cuff.position.x = -9;
      const head = new T.Group(); head.add(fist, thumb, cuff);
      const coil = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(61 * 3), 3)), steel); coil.frustumCulled = false;
      group.add(head, coil);
      return { group, head, coil, dispose() { for (const m of [fist, thumb, cuff, coil]) { m.geometry.dispose(); m.material.dispose(); } } };
    }
    function rayShot(color) {
      const group = new T.Group(), mk = (r, c, o) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 7, 1, true), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); m.rotation.z = -Math.PI / 2; group.add(m); return m; };
      const parts = [mk(1.1, '#ffffff', .9), mk(3.6, color, .42)];
      return { group, parts, dispose() { for (const m of parts) { m.geometry.dispose(); m.material.dispose(); } } };
    }
    function armBurst(id, kind, x, y, z, dx, dz) {
      const key = id + ':' + kind;
      const b = pools.bursts.take(key) || globalThis.HushArms?.burst(T, id, kind);
      if (!b) return;
      b.poolKey = key;
      scene.add(b.group); b.start({ at: [x, y, z], dir: [dx, 0, dz] }); armBursts.push(b);
      if (armBursts.length > 14) releaseBurst(armBursts.shift());
    }
    // Hunter's shots in the air, each its own thing; where one ends it bursts.
    function keepArmShots(state, dt) {
      const HA = globalThis.HushArms;
      if (!HA) return;
      const live = liveShots;
      live.clear();
      for (const shot of state.shots || []) {
        if (!shot.arm) continue;
        live.add(shot);
        let fly = armFlying.get(shot);
        if (!fly) {
          const row = globalThis.HushWorld.arms.find(w => w.id === shot.arm) || { cls: 'blaster', effect: 'pop', shot: '#ffffff' };
          const kind = isLaser(row) ? 'laser' : row.cls;
          const model = pools.shots.take(shot.arm) ||
            (kind === 'knuckle' ? gloveShot() : kind === 'laser' ? rayShot(row.shot) : HA.shot(T, shot.arm));
          fly = { model, id: shot.arm, kind, from: [shot.x, shot.y] }; scene.add(model.group); armFlying.set(shot, fly);
        }
        fly.x = shot.x; fly.z = shot.y; fly.dx = shot.dx; fly.dz = shot.dy;
        const along = clamp((shot.gone || 0) / (shot.range || 1), 0, 1), far = Math.hypot(shot.x - fly.from[0], shot.y - fly.from[1]), turn = -Math.atan2(shot.dy, shot.dx);
        // grenades are lobbed high, arrows a little; the rest go flat
        fly.y = 14 + Math.sin(Math.PI * along) * (fly.kind === 'launcher' ? 90 : fly.kind === 'bow' ? 22 : 0);
        if (fly.kind === 'knuckle') {
          const m = fly.model; m.group.position.set(0, 0, 0); m.head.position.set(shot.x, 16, shot.y); m.head.rotation.y = turn; m.head.scale.setScalar(1 + .25 * Math.sin(time * 30));
          const p = m.coil.geometry.attributes.position, bx = state.boat.x, bz = state.boat.y, nx = -shot.dy, nz = shot.dx;
          for (let i = 0; i <= 60; i++) { const f = i / 60, w = Math.sin(f * Math.PI * 24) * 4; p.setXYZ(i, bx + (shot.x - bx) * f + nx * w, 16 + Math.cos(f * Math.PI * 24) * 4, bz + (shot.y - bz) * f + nz * w); }
          p.needsUpdate = true;
        } else if (fly.kind === 'laser') {
          const length = Math.max(1, Math.min(150, far)); fly.model.group.position.set(shot.x - shot.dx * length / 2, 15, shot.y - shot.dy * length / 2); fly.model.group.rotation.y = turn;
          for (const [i, m] of fly.model.parts.entries()) { m.scale.set(i ? 1 + .4 * Math.sin(time * 70) : 1, length, i ? 1 + .4 * Math.sin(time * 70) : 1); }
        } else {
          fly.model.group.position.set(shot.x, fly.y, shot.y);
          fly.model.group.scale.setScalar(fly.kind === 'blaster' ? 1.5 + .45 * Math.sin(time * 22) : fly.kind === 'launcher' ? 1.9 : 1);
          fly.model.update(dt, { time, dir: [shot.dx, 0, shot.dy] });
        }
      }
      for (const [shot, fly] of armFlying) if (!live.has(shot)) {
        armBurst(fly.id, 'impact', fly.x, 4, fly.z, fly.dx, fly.dz); ripple(fly.x, fly.z, 46, 1.4, .9);
        if (fly.kind === 'launcher') { spray(fly.x, fly.z, 46, 2.1, 34, 0); ripple(fly.x, fly.z, 120, 2.2, 1); shake = Math.max(shake, 3.4); }
        else spray(fly.x, fly.z, 9, 1, 12, 0);
        scene.remove(fly.model.group); pools.shots.release(fly.id, fly.model, time); armFlying.delete(shot);
      }
      for (let i = armBursts.length - 1; i >= 0; i--) { const b = armBursts[i]; b.update(dt); if (b.done) { releaseBurst(b); armBursts.splice(i, 1); } }
    }
    let heroAct = null, heroSwim = null, heroTurn = 0, heroAngle = null, heroSplash = 0, heroHarp = 'h1';
    // Tackle effects (HushTackle.fx): the ribbon behind a cast, the streak behind a thrown harpoon, the hit.
    const tackleFx = [], flyers = new Map(), flyUp = new T.Vector3(0, 1, 0), flyDir = new T.Vector3();
    function tackleEffect(kind, color, params) {
      const HT = globalThis.HushTackle; if (!HT?.fx) return null;
      try { const f = HT.fx(T, kind, color); scene.add(f.group); f.start({ camera, ...params }); tackleFx.push(f); return f; } catch (error) { console.warn('tackle fx', error); return null; }
    }
    function runTackleFx(dt) {
      for (let i = tackleFx.length - 1; i >= 0; i--) { const f = tackleFx[i]; f.update(dt); if (f.done) { scene.remove(f.group); f.dispose?.(); tackleFx.splice(i, 1); } }
    }
    function flyer(id) {
      const HT = globalThis.HushTackle; if (!HT) return null;
      let m = flyers.get(id);
      if (!m) { m = HT.harpoon(T, id.split('#')[0], {}); m.group.visible = false; m.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); scene.add(m.group); flyers.set(id, m); }
      return m;
    }
    function heroFrame(state, crew, wear, b, cos, sin, speed, dt) {
      const hero = crew.hero, worn = state.worn || {}, W = globalThis.HushWorld || {};
      const piece = (slot) => (((W.forge || []).find(item => item.id === worn[slot]) || (W.relics || []).find?.(item => item.id === worn[slot]) || {}).look) || {};
      const r = piece('robe'), m = piece('mask'), h = piece('hat');
      const clothes = { hat: { color: wornGold ? '#f0c040' : h.color || wear.hat, accent: h.accent, style: h.style || 1 }, mask: { color: m.color, accent: m.accent || wear.scarf, style: m.style || 1 },
        robe: { color: r.color || wear.coat, accent: r.accent, style: r.style || 1 }, rod: { rank: W.rodStyle(state) }, scarf: wear.scarf };
      hero.dress(clothes);
      globalThis.__heroLook = clothes;   // the corner of the screen shows his face dressed the same way
      if (heroAngle === null) heroAngle = b.angle;
      let swing = b.angle - heroAngle; swing = Math.atan2(Math.sin(swing), Math.cos(swing)); heroAngle = b.angle;
      heroTurn += (swing / Math.max(dt, .001) - heroTurn) * Math.min(1, dt * 8);
      const local = (x, y) => { const dx = x - b.x, dy = y - b.y; return [dx * cos + dy * sin, -dx * sin + dy * cos]; };
      let face = b.angle - Math.PI / 2; face = Math.atan2(Math.sin(face), Math.cos(face));
      const s = { time, speed, turn: heroTurn, rowPhase, rowPower, pose: 'idle', wind: [0, 0], strain: 0, bigness: 0 };
      if (heroAct && time - heroAct.at > heroAct.life) heroAct = null;
      if (cheer && time >= cheer.at) {
        const t = time - cheer.at;
        if (t > cheer.life) { if (cheer.model) { scene.remove(cheer.model.group); cheer.model.dispose(); } cheer = null; }
        else { s.pose = cheer.big ? 'lift' : 'show'; s.poseT = t; s.faceYaw = face; s.bigness = clamp(cheer.long / 260, 0, 1); }
      }
      if (state.sinking) s.pose = 'swim';
      else if (cheer && time < cheer.at) {
        // He watches it: bent into the pull, then turning under it as it comes over.
        const t = time - cheer.started, p = cheer.pos || { x: cheer.from.x, z: cheer.from.y };
        s.pose = 'fight'; s.pull = local(p.x, p.z); s.strain = t < HOOK ? 1 : clamp(1 - (t - HOOK) / FLY, .1, 1); s.yank = t < HOOK + .2 ? 1 : 0;
      }
      else if (cheer) { /* set above */ }
      else if (state.haul && !heroAct) { s.pose = 'fight'; s.pull = local(state.haul.x, state.haul.y); s.strain = clamp(state.haul.rope ?? .5, 0, 1); }
      else if (state.reel && state.line) {
        const r = state.reel, f = reelFeel(r);
        s.pose = 'fight'; s.pull = local(state.line.x, state.line.y); s.strain = clamp(r.tension ?? .5, 0, 1);
        s.near = f.near; s.yank = f.yank; s.slip = f.slip; s.move = r.moves?.[r.beat] || 'leap';
      }
      else if (armModelNow && state.tool === 'gun' && !state.line) {
        const HA = globalThis.HushArms, since = armShot ? time - armShot.at : 9;
        const cls = globalThis.HushWorld.arms.find(a => a.id === (state.armId || 'reedpop'))?.cls || 'blaster';
        s.pose = 'arm'; s.aim = armShot ? local(armShot.x, armShot.y) : [60, 0];
        s.arm = { ...(since < 1.6 ? HA.pose(cls, since, armShot.n) : {}), hold: armModelNow.hold };
        // and he squashes like a bellows with it, and it shoves the boat
        if (armKick && !armKick.shoved) { armKick.shoved = true; hullPitchV -= armKick.big * 1.3 * Math.cos(armKick.angle - state.boat.angle); hullRollV += armKick.big * 1.6 * Math.sin(armKick.angle - state.boat.angle); }
        if (skiff.crew.hero) { const q = armKick ? Math.max(0, 1 - (time - armKick.at) / .4) : 0, w = Math.sin(q * Math.PI * 2.2) * q * (armKick?.big || 0); skiff.crew.hero.group.scale.set(1.5 * (1 + .28 * w), 1.5 * (1 - .34 * w), 1.5 * (1 + .28 * w)); }
        // (the kick is written large: from this far up a small one cannot be seen)
        if (s.arm.recoil) s.arm.recoil *= 2.2;
      }
      else if (state.salvage) { s.pose = 'fight'; s.pull = local(state.salvage.x, state.salvage.y); s.strain = .35; }
      else if (state.line) { s.pose = castFlight ? 'cast' : state.line.phase === 'bite' ? 'bite' : 'wait'; s.pull = local(state.line.x, state.line.y); if (castFlight) s.poseT = time - castFlight.at; }
      else if (heroAct) { s.pose = heroAct.pose; s.poseT = time - heroAct.at; if (Number.isFinite(heroAct.x)) s.aim = local(heroAct.x, heroAct.y); s.kick = clamp(1 - (time - heroAct.at) / .3, 0, 1); }
      else if (yardOn) {
        const what = (tryOn || '').split(':')[0], forged = what === 'forge' ? (globalThis.HushWorld?.forge || []).find(x => x.id === tryOn.slice(6))?.slot : '';
        // Trying a weapon he raises it; trying a rod he holds it out over the water.
        if (what === 'arm' && armModelNow) { s.pose = 'arm'; s.aim = [8, 60]; s.arm = { hold: armModelNow.hold }; }
        else if (forged === 'rod') { s.pose = 'wait'; s.pull = [70, 10]; }
        else { s.pose = 'dock'; s.faceYaw = face; }
      }
      else if (rowPower > .06 || time - dashAt < .5) s.pose = 'row';
      if (time - dashAt < .5) { s.rowPower = 1; s.rowPhase = rowPhase + (time - dashAt) * 16; }
      // His whole body goes into it: back against the pull, then over to wherever the thing is coming down.
      if (!state.sinking && !heroSwim) {
        let tiltX = 0, tiltZ = 0;
        if (cheer && time < cheer.at) {
          const t = time - cheer.started, p = cheer.pos || { x: cheer.from.x, z: cheer.from.y };
          const [lx, lz] = local(p.x, p.z), far = Math.hypot(lx, lz) || 1, nx = lx / far, nz = lz / far;
          const after = t - HOOK - FLY, wobble = after > 0 ? Math.sin(after * 17) * (cheer.kind === 'snatch' ? .08 : .22) : 0;
          const lean = t < HOOK ? -.34 * (t / HOOK) : t < HOOK + FLY ? -.34 + (t - HOOK) / FLY * .74 : .4 * clamp(1 - after / cheer.extra, .2, 1);
          tiltZ = -nx * lean + nz * wobble; tiltX = nz * lean + nx * wobble;
        }
        hero.group.rotation.set(tiltX, 0, tiltZ);
      }
      // Abandon ship: he jumps clear and swims for it while she goes down; he is back aboard when the boat is.
      if (state.sinking && !heroSwim) {
        hero.group.getWorldPosition(handAt);
        const away = b.angle + 2.3;
        heroSwim = { at: time, x: handAt.x, y0: handAt.y, z: handAt.z, yaw: away };
        scene.add(hero.group);
      }
      if (heroSwim && !state.sinking) { skiff.group.add(hero.group); hero.group.position.copy(crew.heroHome || crew.figure.position); hero.group.rotation.set(0, 0, 0); heroSwim = null; }
      if (heroSwim) {
        const t = time - heroSwim.at, out = Math.min(t, .6) / .6 * 22 + Math.max(0, t - .6) * 30;
        s.poseT = t; s.speed = 30;
        const hx = heroSwim.x + Math.cos(heroSwim.yaw) * out, hz = heroSwim.z + Math.sin(heroSwim.yaw) * out;
        hero.group.position.set(hx, heroSwim.y0 * clamp(1 - t / .6, 0, 1) + (t > .6 ? Math.sin(time * 7) * .35 : 0), hz);
        hero.group.rotation.set(0, -heroSwim.yaw, 0);
        if (t > .55 && time > heroSplash) { heroSplash = time + (t < .8 ? .08 : .3); ripple(hx, hz, t < .8 ? 34 : 15, 1.2, t < .8 ? .95 : .7); }
      }
      // His rod is the one he wears; his harpoon grows with his level until harpoons are forged like rods.
      heroHarp = state.harpoonId || 'h1';
      hero.tackle?.(state.worn?.rod || 'reed', heroHarp);
      // Everyone carries something: before the first weapon is forged it is the plain reed popper.
      armPlain = !state.armId;
      armModelNow = hero.arms?.(state.armId || 'reedpop') || null;
      if (s.pose === 'cast') { s.castDur = .95; s.swing = globalThis.HushTackle?.swing?.(state.worn?.rod || 'reed'); } else s.swing = null;
      // He is drawn on twos, like hand animation (twelve poses a second), and the sea's gusts pull at his scarf.
      {
        const w = shared.uWind.value, g = (.25 + gustAt(state.boat.x, state.boat.y, time) * 1.1) * w.z, a = state.boat.angle;
        s.wind = [(w.x * Math.cos(a) + w.y * Math.sin(a)) * g, (w.y * Math.cos(a) - w.x * Math.sin(a)) * g];
        heroHeld += dt;
        if (heroHeld >= 1 / 12 - .002) { hero.update(Math.min(heroHeld, .1), s); heroHeld = 0; }
      }
      // The yank: the rod bends, the line snaps tight, it flies out of the sea, and he gets it, one way or another.
      if (cheer?.model && time < cheer.at) {
        const t = time - cheer.started, g = cheer.model.group, b = state.boat;
        hero.hold.getWorldPosition(handAt);
        const hx = handAt.x, hy = handAt.y + (cheer.big ? 9 + cheer.long * .3 : 3), hz = handAt.z;
        const fx = cheer.from.x - b.x, fz = cheer.from.y - b.y, far = Math.hypot(fx, fz) || 1;
        // (Across the way it flies, for the ones that come in wide.)
        const ax = -fz / far * cheer.side, az = fx / far * cheer.side;
        const say = (word, y, size = 1) => { if (cheer.said !== word) { cheer.said = word; pop(word, '#fff2b0', hx, y, hz, size); } };
        let x = cheer.from.x, y = 1.5, z = cheer.from.y, roll = Math.sin(t * 19) * .5, tip = 0, taut = true;
        if (t < HOOK) {   // still in the water, fighting it
          const k = t / HOOK, tug = Math.sin(t * 34) * 5 * (1 - k * .5);
          x += fx / far * k * 14 + ax * tug; z += fz / far * k * 14 + az * tug; y = -2 + Math.abs(Math.sin(t * 15)) * 6;
          if (time > landSplash) { landSplash = time + .09; ripple(x, z, 26, 1.4, .9); spray(x, z, 5, 1.1, 14, 0); }
        } else if (t < HOOK + FLY) {   // out it comes
          if (!cheer.out) { cheer.out = true; spray(x, z, 34, 2.4, 30, 0); ripple(x, z, 70, 2, 1); ripple(x, z, 120, 2.6, .5); shake = Math.max(shake, cheer.big ? 6 : 3); }
          const u = (t - HOOK) / FLY, high = cheer.big ? 0 : 34 + far * .22 + cheer.long * .5, wide = Math.sin(Math.PI * u) * (cheer.kind === 'wide' ? 55 : 8);
          x += (hx - x) * u + ax * wide; z += (hz - z) * u + az * wide;
          y += (hy - y) * u + Math.sin(Math.PI * u) * high;
          roll = cheer.big ? 0 : u * TAU * 2 * cheer.side;
          tip = Math.sin(u * TAU) * (cheer.big ? .1 : .8);
          taut = u < .55;
        } else {   // the catching of it
          const v = clamp((t - HOOK - FLY) / cheer.extra, 0, 1);
          taut = false; x = hx; y = hy; z = hz;
          const hop = (p, height, out) => { y = hy + Math.sin(Math.PI * p) * height; x = hx + ax * Math.sin(Math.PI * p) * out; z = hz + az * Math.sin(Math.PI * p) * out; roll = p * TAU * cheer.side; };
          if (cheer.kind === 'fumble') { say('WHOA!', hy + 34); hop(v, 30, 16); }
          else if (cheer.kind === 'juggle') { say(v < .5 ? 'OOP!' : 'OOP! GOT IT', hy + 34); hop((v * 2) % 1, v < .5 ? 28 : 18, v < .5 ? 14 : -14); }
          else if (cheer.kind === 'bonk') { say('BONK!', hy + 40, 1.2); if (v < .3) { y = hy + 20 * (1 - v / .3 * .2); roll = .4; } else hop((v - .3) / .7, 24, 12); }
          else { if (cheer.big) say('HEEAVE!', hy + 50, 1.4); roll = Math.sin(t * 24) * .35 * (1 - v); y = hy - Math.sin(Math.PI * v) * (cheer.big ? 10 : 4); }
          if (cheer.kind !== 'snatch' && !cheer.touched) { cheer.touched = true; shake = Math.max(shake, 2); spray(hx, hz, 12, 1.2, 12, 0); }
        }
        cheer.pos = { x, y, z }; cheer.taut = taut;
        g.scale.setScalar(cheer.long);
        g.position.set(x, y, z);
        g.rotation.order = 'YXZ';
        g.rotation.set(tip, Math.atan2(-fz, -fx) * -1 + Math.sin(t * 13) * .3, roll);
        cheer.model.update(dt, { pace: 140, turn: Math.sin(t * 17) * 3.4, size: 30, time, hooked: true });
      }
      // The catch sits in his hands: held out for a small one, overhead for a giant.
      if (cheer?.model && time >= cheer.at) {
        const t = time - cheer.at, up = clamp(t / .3, 0, 1) * clamp((cheer.life - t) / .35, 0, 1), pop = up * (1 + Math.max(0, .3 - t) * .8);
        hero.hold.getWorldPosition(handAt);
        const g = cheer.model.group, sway = cheer.big ? Math.sin(t * 2.6) * .12 : Math.sin(t * 5) * .06;
        g.scale.setScalar(cheer.long * pop);
        g.position.set(handAt.x, handAt.y + (cheer.big ? 9 + cheer.long * .3 : cheer.flat ? 2 : 3.5) + Math.sin(t * 5) * .5, handAt.z + (cheer.big ? 0 : 2));
        g.rotation.order = 'YXZ';
        g.rotation.set(cheer.flat ? .55 : -.7, (cheer.big ? .25 : 0) + Math.sin(t * 1.7) * .12, sway);
        cheer.model.update(dt, { pace: 70, turn: Math.sin(t * 11) * 2.4, size: 30, time, hooked: true });
      }
    }

    // Place the spray along the actual attack, including near misses. Moving fronts keep churning the water.
    function strikeWater(h, trail=false) {
      const line=h.shape==='line', arc=h.shape==='cone', ring=h.shape==='ring';
      if (!(line || arc || ring || h.shape==='circle')) return;
      if (!line && !arc && !ring) {
        const r=clamp(h.radius,22,165);
        ripple(h.x,h.y,r*1.4,1.25,1);
        ripple(h.x,h.y,r*1.95,2,.75,.14);
        spray(h.x,h.y,Math.round(12+r*.22),clamp(35+r*.27,40,74),r*1.45);
        return;
      }
      const count=trail?7:line?12:arc?10:18;
      for(let i=0;i<count;i++) {
        const t=(i+.5)/count;
        const a=ring?TAU*t+time:h.angle+(arc?(t-.5)*h.spread:0);
        const d=line?t*h.length:h.radius*(arc?.84:1);
        const x=h.x+Math.cos(a)*d,z=h.y+Math.sin(a)*d;
        spray(x,z,trail?2:5,trail?30:48,h.width||32,[Math.cos(a)*16,Math.sin(a)*16]);
        if (!trail || i%3===0) ripple(x,z,clamp(h.width||52,26,74),1.1,trail?.48:.91);
      }
    }

    function event(e) {
      if (e.type === 'strike') strikeWater(e);
      if (e.type === 'damage' && e.impact) {
        const {angle,heading,force}=e.impact, dx=Math.cos(angle), dz=Math.sin(angle);
        hullPitchV -= Math.cos(angle-heading)*force*2.5;
        hullRollV += Math.sin(angle-heading)*force*3;
        hullHeaveV += force*48;
        spray(e.x-dx*20,e.y-dz*20,44,48+force*24,42,[dx*38,dz*38]);
        ripple(e.x,e.y,72+force*58,1.6,1);
      }
      if (e.type === 'escape' && e.reason === 'outmatched') react('damage', 2);
      else react(e.type, e.type === 'spot' || e.type === 'boss' ? 3 : e.type === 'catch' ? 2 : 1);
      if (Number.isFinite(e.x) && Number.isFinite(e.y)) pendingEvents.push(e);
      // Land coming up out of the sea: it shakes, and the water boils round it.
      if (e.type === 'rise') { shake = 9; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, R = e.size * .4; spray(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, 10, 2.2, 30, 0); } ripple(e.x, e.y, e.size, 3, 1); ripple(e.x, e.y, e.size * 2, 5, .8, .4); reveal = { at: time - .2, x: e.x, y: e.y, life: 4.2 }; }
      if (e.type === 'fire' && armPlain && armModelNow) {
        armShot = { at: time, x: e.toX, y: e.toY, n: (armShot?.n || 0) + 1 };
        armModelNow.fire(); armModelNow.muzzle.updateWorldMatrix(true, false); armModelNow.muzzle.getWorldPosition(handAt);
        armBurst('reedpop', 'muzzle', handAt.x, handAt.y, handAt.z, Math.cos(e.angle || 0), Math.sin(e.angle || 0));
      }
      if (e.type === 'frog') {
        if (e.stage === 'bonk') pop(pick(['RIBBIT?!', 'BWORP!', 'GWAH!']), '#d8f070', e.x, 30, e.y, 1.2);
        const big = (e.size || 60) / 60;
        if (e.stage === 'land') { spray(e.x, e.y, Math.round(34 * big), 1.5, 30 * big, 0); ripple(e.x, e.y, 70 * big, 2, 1); ripple(e.x, e.y, 130 * big, 2.6, .6); }
        else if (e.stage === 'leap') { spray(e.x, e.y, Math.round(14 * big), 1, 18 * big, 0); ripple(e.x, e.y, 60 * big, 1.6, .8); }
      }
      if ((e.type === 'strike' && e.crit) || e.type === 'catch') { globalThis.__hitStop = performance.now() + (e.type === 'catch' ? 130 : 80); shake = Math.max(shake, 3); if (Number.isFinite(e.x)) spray(e.x, e.y, 22, 1.4, 22, 0); }
      if (e.type === 'clash') { spray(e.x, e.y, 46, 2.4, 40, 0); ripple(e.x, e.y, 90, 2.2, 1); ripple(e.x, e.y, 170, 3, .6); shake = Math.max(shake, 3); pop('CRASH!', '#ffd27a', e.x, 40, e.y, 1.3); }
      if (e.type === 'armfire') {
        armShot = { at: time, x: e.toX, y: e.toY, n: (armShot?.n || 0) + 1 };
        const a = globalThis.HushWorld.arms.find(w => w.id === e.arm), HA = globalThis.HushArms;
        if (a && HA) {
          armModelNow?.fire();
          armKick = { at: time, big: a.cls === 'launcher' ? 1 : a.cls === 'blaster' ? .8 : .5, angle: e.angle };
          shake = Math.max(shake, .8 + 2.2 * (globalThis.HushWorld.armClasses[a.cls].recoil || .5));
          if (armModelNow) { armModelNow.muzzle.updateWorldMatrix(true, false); armModelNow.muzzle.getWorldPosition(handAt); armBurst(a.id, 'muzzle', handAt.x, handAt.y, handAt.z, Math.cos(e.angle), Math.sin(e.angle)); }
        }
      }
      if (e.type === 'damage' || e.type === 'wreck') shake = e.type === 'wreck' ? 9 : 3.5 + 3 * (e.impact?.force || .33);
      if (e.type === 'wreck') flashDark = .34;
      if (e.type === 'adrift') flashDark = 1;
      if (e.type === 'boss') { shake = 7; if (Number.isFinite(e.x) && Number.isFinite(e.y)) reveal = { at: time - .2, x: e.x, y: e.y, life: 4.6 }; }
      if (e.type === 'frogcaught' && e.frog) frogCaught(e);
      if (e.type === 'catch' && e.species) {
        // He stands, lifts it over his head and shows it to the sky.
        if (cheer?.model) { scene.remove(cheer.model.group); cheer.model.dispose(); }
        const model = bodyOf({ species: e.species, phase: 2, shiny: e.shiny, strain: e.strain });
        const size = e.size || speciesInfo()[e.species]?.size || 40, big = e.big ?? size >= 140;
        // Giants are heaved straight in. Small catches can tumble and flip.
        const kind = big ? 'heave' : ['snatch', 'snatch', 'fumble', 'fumble', 'juggle', 'bonk', 'wide'][Math.floor(Math.random() * 7)], extra = CATCHES[kind];
        cheer = { at: time + HOOK + FLY + extra, kind, extra, side: Math.random() < .5 ? 1 : -1, from: { x: e.x, y: e.y }, started: time, model, size, big, life: big ? 4.4 : 3.2, long: big ? clamp(size * .62, 70, 300) : skiff.crew.hero ? clamp(size * .5, 20, 38) : clamp(size * .55, 30, 54), flat: /crab|turtle|ray|star|frog|newt|slug|clam|urchin|robot|croc/.test(model?.plan || '') };
        if (model) scene.add(model.group);
      }
      // The gun kicks, and a hit is felt.
      if (e.type === 'fire' || e.type === 'armfire') {
        const b = gunBoat, a = Number.isFinite(e.angle) ? e.angle : b.angle, big = e.type === 'fire' ? 1 + Math.min(4, e.guns || 1) * .15 : .8;
        recoil.x -= Math.cos(a) * 7 * big; recoil.z -= Math.sin(a) * 7 * big; recoil.at = performance.now();
        hullPitchV -= .9 * big * Math.cos(a - b.angle); hullRollV += 1.3 * big * Math.sin(a - b.angle);
        ripple(b.x, b.y, 58, 1.5, .8);
      }
      if (e.type === 'fire') { shake = Math.max(shake, 1.2 + Math.min(4, e.guns || 1) * .4); heroAct = { pose: 'gun', at: time, life: .45, x: e.toX ?? e.x, y: e.toY ?? e.y }; }
      if (e.type === 'damage') heroAct = { pose: 'hurt', at: time, life: .55 };
      // The hull strikes something solid: white water at the place, a jolt, and he staggers.
      if (e.type === 'bump' && Number.isFinite(e.x)) { const hit = clamp((e.speed || 60) / 160, .25, 1); spray(e.x, e.y, Math.round(8 + hit * 14), .8 + hit, 16, 0); ripple(e.x, e.y, 30 + hit * 30, 2, .9); shake = Math.max(shake, 1 + hit * 2.2); if (hit > .5 && !heroAct) heroAct = { pose: 'hurt', at: time, life: .4 }; }
      if (e.type === 'npc' && e.ok) for (const craft of raiders.values()) if (craft.userData.folk) craft.userData.happy = 1;
      if (e.type === 'chief') { shake = Math.max(shake, e.stage === 'wake' ? 5 : 3); }
      if (e.type === 'dash' || (e.type === 'sprint' && e.on)) { dashAt = time; ripple(e.x, e.y, 46, 1.1, .95); ripple(e.x, e.y, 24, .8, .9); }
      if (e.type === 'net' || e.type === 'harpoon') heroAct = { pose: e.type, at: time, life: e.type === 'net' ? .9 : .7, x: e.x, y: e.y };
      if (e.type === 'splash' && e.kind === 'ball' && e.struck) shake = Math.max(shake, 1.6);
      extras?.event(e);
    }

    // Life keeps to the dark and comes up only for a few seconds at a time. Returns how far below the surface it is now.
    const TINTS = { shelf: [1, 1, 1], reef: [1.16, 1.0, 1.06], kelp: [.84, 1.08, .86], shoal: [1.14, 1.1, .96], mangrove: [1.2, 1.02, .74],
      current: [.86, .98, 1.16], trench: [.74, .84, 1.2], ice: [1.02, 1.12, 1.22],
      volcano: [1.06, .88, .84], marsh: [1.08, 1.08, .78], canyon: [.88, 1.0, 1.24] };
    const adrift = new Map();
    // Boss lairs (the red gate in the white sea, the field of stone watchers) and what falls from the sky.
    const lairs = new Map(), weather = globalThis.HushWeather ? globalThis.HushWeather.create(T) : null;
    const realmFx = globalThis.HushRealmFx ? globalThis.HushRealmFx.create(T, { scene, aquatic, bedAt }) : null;
    if (weather) scene.add(weather.group);
    const maxZoom = 2.2; // Widest framing of a boss fight, relative to the sailing camera.
    let pale = 0, zoom = 1, reveal = null, lookX = 0, lookZ = 0;
    let sailZoom = 1, framing = false, encounterZoom = null, zoomUntil = 0;
    function adjustZoom(fraction) {
      if (yardOn || cheer) return;
      const from = framing ? encounterZoom ?? zoom : sailZoom;
      const next = clamp(from + fraction * (maxZoom - 1), 1, maxZoom);
      if (framing) encounterZoom = next;
      else sailZoom = next;
      zoomUntil = time + .55;
    }
    const seenLairs = new Set(), handAt = new T.Vector3(), lairMood = { near: 0, mood: null }, titans = new Map();
    let nightNow = 0;
    // Where a boss is about to strike is painted on the water: an outline at once, a fill that grows until it lands.
    const dangers = new Map();
    const dangerShapes = {
      circle: [new T.RingGeometry(.93, 1, 40), new T.CircleGeometry(1, 40)],
      ring: [new T.RingGeometry(.97, 1, 48), new T.RingGeometry(.8, 1, 48)],
      line: [new T.PlaneGeometry(1, 1).translate(.5, 0, 0), new T.PlaneGeometry(1, 1).translate(.5, 0, 0)],
    };
    function danger(h) {
      let d = dangers.get(h.id);
      if (!d) {
        const group = new T.Group(), kind = h.shape === 'cone' ? 'cone' : dangerShapes[h.shape] ? h.shape : 'circle';
        const shapes = kind === 'cone' ? [new T.RingGeometry(.95, 1, 28, 1, -(h.spread || 1) / 2, h.spread || 1), new T.CircleGeometry(1, 28, -(h.spread || 1) / 2, h.spread || 1)] : dangerShapes[kind];
        const make = (geometry, opacity) => { const m = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: '#ff4a22', transparent: true, opacity, depthWrite: false, depthTest: false, side: T.DoubleSide })); m.renderOrder = 20; group.add(m); return m; };
        d = { group, kind, edge: make(shapes[0], .75), fill: make(shapes[1], .3), own: kind === 'cone' ? shapes : [] };
        group.rotation.order = 'XYZ';
        scene.add(group); dangers.set(h.id, d);
      }
      if (h.landed && (h.turn || h.grow || h.kind==='charge') && time >= (d.foamAt ?? 0)) {
        strikeWater(h,true);
        d.foamAt=time+.14;
      }
      const k = clamp((h.t || 0) / Math.max(.05, h.warn || 1), 0, 1), live = (h.t || 0) >= (h.warn || 1), beat = .5 + .5 * Math.sin(time * (8 + k * 14));
      // Leave the red warning readable. Once it lands, let the boat and the spray break the surface.
      d.edge.material.depthTest = d.fill.material.depthTest = live;
      d.group.position.set(h.x, 2.2, h.y);
      d.group.rotation.set(-Math.PI / 2, 0, -(h.angle || 0));
      if (d.kind === 'line') { d.edge.scale.set(h.length || 200, h.width || 40, 1); d.fill.scale.set((h.length || 200) * (live ? 1 : k), h.width || 40, 1); d.edge.material.opacity = live ? .06 : .22 + beat * .12; }
      else if (d.kind === 'ring') { const r = (h.radius || 100) + (h.width || 30) / 2; d.edge.scale.setScalar(r); d.fill.scale.setScalar(r); d.fill.material.opacity = live ? .38 : .12 + k * .4; }
      else { d.edge.scale.setScalar(h.radius || 60); d.fill.scale.setScalar((h.radius || 60) * (live ? 1 : Math.max(.04, k))); }
      if (d.kind !== 'ring') d.fill.material.opacity = live ? .17 : .26 + k * .22 + beat * .08;
      d.fill.material.color.set(live ? '#c0faff' : '#ff4a22'); d.edge.material.color.set(live ? '#fff1c8' : '#ff6a3a');
      if (d.kind !== 'line') d.edge.material.opacity = .6 + beat * .3;
      return d;
    }
    function buildFlotsam(kind) {
      const group = new T.Group(), wood = new T.MeshLambertMaterial({ color: '#a8743e' }), band = new T.MeshLambertMaterial({ color: '#3f3a36' });
      const add = (mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); mesh.castShadow = true; group.add(mesh); return mesh; };
      if (kind === 'barrel') {
        add(new T.Mesh(new T.CylinderGeometry(4.2, 4.2, 9, 12), wood)).rotation.z = Math.PI / 2;
        for (const x of [-2.6, 2.6]) add(new T.Mesh(new T.CylinderGeometry(4.5, 4.5, .9, 12), band), x).rotation.z = Math.PI / 2;
      } else if (kind === 'wreck') {
        // A piece of a sunk ship: a raft of broken planking, a stump of mast with a rag, a hoop of a barrel, still smoking.
        const dark = new T.MeshLambertMaterial({ color: '#5b3d26' }), rag = new T.MeshLambertMaterial({ color: '#b8352a', side: T.DoubleSide });
        for (let i = 0; i < 5; i++) { const plank = add(new T.Mesh(new T.BoxGeometry(15 - i * 1.6, 1.1, 2.6), i % 2 ? dark : wood), (i % 2 - .5) * 2.4, 0, (i - 2) * 2.8); plank.rotation.y = (i % 3 - 1) * .12; }
        add(new T.Mesh(new T.BoxGeometry(2.2, 1.2, 15), dark), -2, .9, 0).rotation.y = .2;
        add(new T.Mesh(new T.CylinderGeometry(.9, 1.2, 13, 6), dark), 3, 6, -2).rotation.z = -.34;
        add(new T.Mesh(new T.PlaneGeometry(6, 4), rag), 7.4, 10.4, -2).rotation.z = -.5;
        add(new T.Mesh(new T.TorusGeometry(2.6, .5, 5, 10), band), -4.6, 1.6, 3.6).rotation.x = 1.2;
        group.userData.smokes = true;
      } else if (kind === 'crate') {
        add(new T.Mesh(new T.BoxGeometry(8, 6, 8), wood));
        add(new T.Mesh(new T.BoxGeometry(8.4, 1, 8.4), band), 0, 2);
        add(new T.Mesh(new T.BoxGeometry(3, .5, 3), new T.MeshLambertMaterial({ color: '#d83a2a' })), 0, 3.1);
      } else if (kind === 'bottle') {
        const glass = new T.MeshLambertMaterial({ color: '#6fd0a8', emissive: '#1a5a48' });
        add(new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 6, 10), glass)).rotation.z = 1.2;
        add(new T.Mesh(new T.CylinderGeometry(.6, .9, 2.6, 8), glass), 3.4, 1.3).rotation.z = 1.2;
        add(new T.Mesh(new T.CylinderGeometry(.7, .7, .9, 8), wood), 4.8, 1.9).rotation.z = 1.2;
        add(new T.Mesh(new T.BoxGeometry(2.6, 1.6, .4), new T.MeshLambertMaterial({ color: '#f4ecd0' })), -.4, 0, 0).rotation.z = 1.2;
      } else {
        const gold = new T.MeshLambertMaterial({ color: '#f0c040', emissive: '#7a5208' });
        add(new T.Mesh(new T.BoxGeometry(11, 5.5, 7.5), new T.MeshLambertMaterial({ color: '#7a4a2a' })));
        const lid = add(new T.Mesh(new T.CylinderGeometry(3.75, 3.75, 11, 12, 1, false, 0, Math.PI), new T.MeshLambertMaterial({ color: '#8f5a32' })), 0, 2.7);
        lid.rotation.set(0, 0, Math.PI / 2); lid.rotation.x = Math.PI / 2;
        for (const x of [-3.6, 3.6]) add(new T.Mesh(new T.BoxGeometry(1.1, 6, 7.9), gold), x, .2);
        add(new T.Mesh(new T.BoxGeometry(1.8, 2, .6), gold), 0, 1.2, 3.9);
      }
      if (kind === 'chest' || kind === 'bottle') {
        const glint = new T.Mesh(new T.OctahedronGeometry(1.3), new T.MeshBasicMaterial({ color: '#fff6c8' }));
        glint.position.set(0, 9, 0);
        group.add(glint);
        group.userData.glint = glint;
      }
      group.scale.setScalar(kind === 'chest' ? 1.5 : 1.25);
      return group;
    }
    function swimDepth(entity, state, floor) {
      const size = entity.size || 16;
      const seed = randomAt((entity.phase || 1) * 3.1, size);
      const period = 15 + seed * 16 + Math.min(14, size * .02);
      const turn = (time / period + seed * 7) % 1;
      const showing = size > 300 ? .30 : .34;
      const t = clamp((turn - (1 - showing)) / showing, 0, 1);
      let up = entity.shown === undefined ? Math.sin(Math.PI * t) ** .8 : clamp(entity.shown, 0, 1) ** .8;
      if (state.line?.targetId === entity.id) up = Math.max(up, state.line.phase === 'towing' || state.line.phase === 'bite' ? 1 : .55);
      if (state.boss?.id === entity.id && state.boss.phase === 'lunge') up = 1;
      if (String(entity.id).startsWith('fleet-')) return 3.5 + size * .03 + Math.sin(time * .79) * .8;
      // Where it keeps itself: shell-backs and newts rest on the bottom among the rock, rays skim just above it,
      // jellies hang near the light, and the giants stay far down where the water closes over them.
      const habit = habitOf(entity.species);
      let shallow = 5 + size * .022, hidden = Math.min(floor - 5, 40 + size * .10);
      if (habit === 'shell' || habit === 'newt' || habit === 'crab') { hidden = floor - 3 - size * .02; shallow = Math.max(6, floor * .45); }
      else if (habit === 'ray') { hidden = floor - 5; shallow = Math.max(6, floor * .35); }
      else if (habit === 'jelly') { hidden = Math.min(floor - 4, 44); shallow = 4; }
      if (size > 300) { hidden = 100 + size * .05; shallow = 15 + size * .02; }
      if (speciesInfo()[entity.species]?.boss) { hidden = 205; shallow = 30; }
      // The old machines stand upright: up close their heads come to just under the surface.
      if (speciesInfo()[entity.species]?.machine) { hidden = 60 + size * .42; shallow = 22 + size * .33; }
      // (The great louse walks high, so its legs are seen.)
      if (entity.species === 'trenchlouse') { shallow = 6; hidden = 34; up = Math.max(up, .55); }
      hidden = Math.max(shallow + 4, hidden);
      return hidden + (shallow - hidden) * up + Math.sin(time * .79 + (entity.phase || 0)) * 1.5;
    }

    let yardAt = 0, yardWas = false, titleOn = false;
    // A slower computer gets a smaller canvas: the resolution steps down while frames stay long, and back up when there is room.
    const pace = { scale: 1, last: 0, sum: 0, n: 0, good: 0 };
    function keepPace() {
      const now = performance.now(), gap = now - pace.last; pace.last = now;
      if (gap > 200 || document.hidden) return;
      pace.sum += gap; pace.n++;
      if (pace.sum < 3000) return;
      const mean = pace.sum / pace.n; pace.sum = 0; pace.n = 0;
      let next = pace.scale;
      if (mean > 24) { next = Math.max(.55, pace.scale - .15); pace.good = 0; }
      else if (mean < 17.5 && ++pace.good >= 6) { next = Math.min(1, pace.scale + .15); pace.good = 0; }
      if (next !== pace.scale) { pace.scale = next; resize(); }
    }

    const seen = new Set(), seenSchools = new Set(), seenRaiders = new Set(), all = [];
    // What hides in the terrain (ambush3d.js): one set piece at a time, where `state.ambush` says.
    let hidden = null;
    function keepAmbush(world, state, dt) {
      const want = globalThis.HushAmbush ? state.ambush : null;
      if (hidden && (!want || hidden.id !== want.id || hidden.world !== world)) {
        scene.remove(hidden.piece.group);
        hidden.piece.dispose?.();
        hidden.world.setSolids?.('ambush', null);
        hidden = null;
      }
      if (!want) return;
      if (!hidden) {
        const kind = want.kind === 'pack' ? 'ruins' : want.kind;
        const piece = globalThis.HushAmbush.build(T, kind, Math.abs(Math.round(want.x * 3 + want.y * 7)) % 997, { material: (k, m) => k === 'glow' || k === 'fx' ? m : aquatic(m) });
        if (!piece) return;
        scene.add(piece.group);
        hidden = { id: want.id, kind, piece, world, awake: 0, sunk: 0, x: want.x, y: want.y, angle: want.angle || 0, hp: 1, shown: false };
        if (kind === 'tower') world.setSolids?.('ambush', [{ x: want.x, y: want.y, r: 46 }]);
      }
      // First sight of it: the camera draws back and looks its way for a few seconds.
      if (!hidden.shown && !state.boss && Math.hypot(want.x - state.boat.x, want.y - state.boat.y) < 560) { hidden.shown = true; reveal = { at: time, x: want.x, y: want.y, life: 4.5 }; }
      const e = (state.creatures || []).find(c => c.ambush && c.id === want.id);
      const alive = e && !e.spent;
      if (alive) { hidden.x = e.x; hidden.y = e.y; hidden.angle = e.angle || 0; hidden.hp = e.maxHp ? clamp(e.hp / e.maxHp, 0, 1) : 1; }
      const rise = want.kind === 'elder' || want.kind === 'pack' ? Boolean(want.awake) : Boolean(alive && e.engaged);
      hidden.awake += ((rise ? 1 : 0) - hidden.awake) * (1 - Math.exp(-dt * (rise ? 1.4 : .6)));
      // Seen off, the living part of it goes down under; a tower and drowned stones stay where they are.
      if (!alive && want.kind !== 'pack' && want.kind !== 'tower') hidden.sunk = Math.min(1, hidden.sunk + dt / 14);
      const group = hidden.piece.group;
      group.position.set(hidden.x, -hidden.sunk * 150, hidden.y);
      group.rotation.y = -hidden.angle;
      // (Sized to be read from the sailing camera; the drowned stones lifted to where the water lets them be seen.)
      group.scale.setScalar({ isle: 1.5, coil: 1.4, elder: 1.6, tower: 1.1, ruins: 1 }[hidden.kind] || 1);
      if (hidden.kind === 'ruins') group.position.y = 26;
      hidden.piece.update(dt, { time, awake: hidden.awake, attack: alive && e.attack ? e.attack.kind : null, hp: hidden.hp, downed: Boolean(e?.downed), speed: e?.v || 0 });
      if (rise && want.kind !== 'pack' && want.kind !== 'elder' && Math.random() < dt * 3) ripple(hidden.x + (Math.random() - .5) * 200, hidden.y + (Math.random() - .5) * 200, 34, 2.2, .6);
    }
    function draw(world, dt) {
      if (lastWorld && world !== lastWorld) {
        releaseBelow();
        belowNext = cycle ? 0 : 25;
        for (const [id, item] of swimmers) releaseSwimmer(id, item, false);
        for (const [id, group] of schools) releaseSchool(id, group);
        for (const fly of armFlying.values()) { scene.remove(fly.model.group); fly.model.dispose(); }
        armFlying.clear();
        while (armBursts.length) releaseBurst(armBursts.pop());
        pops.length = 0;
        pools.expire(Infinity);
      }
      pools.expire(time);
      keepPace();
      time += dt;
      shared.uTime.value = time;
      shared.uBoat.value.set(world.state.boat.x, world.state.boat.y, world.state.boat.angle);
      const state = world.state;
      const b = state.boat;
      const speed = Math.hypot(b.vx, b.vy);
      const leap=breachPose(state.reel,b);
      const tx = b.x + b.vx * .22, tz = b.y + b.vy * .22 - 22;
      if (world !== lastWorld || Math.hypot(tx - anchorX, tz - anchorZ) > 760) {
        anchorX = tx; anchorZ = tz; lastWorld = world;
        rings.forEach(r => { r.life = 0; });
        trail.length = 0;
        castFlight = harpoon = null;
      }
      const follow = 1 - Math.exp(-4.4 * dt);
      anchorX += (tx - anchorX) * follow;
      anchorZ += (tz - anchorZ) * follow;
      shake *= Math.exp(-8 * dt);
      const jx = Math.sin(time * 58) * shake, jz = Math.cos(time * 45) * shake * .8;
      yardView += ((yardOn ? 1 : 0) - yardView) * (1 - Math.exp(-2.6 * Math.max(dt, .016)));
      // The orbit is counted from the moment of docking and wrapped to half a turn either way, so coming in or out of
      // the yard is at most one smooth part-turn however long the game has run.
      if (yardOn && !yardWas) yardAt = time; yardWas = yardOn;
      const yardTurn = .6 + Math.sin((time - yardAt) * .09) * .1, yv = yardView * yardView * (3 - 2 * yardView), beam = yardTurn - b.angle, around = yv * Math.atan2(Math.sin(beam), Math.cos(beam));
      // The camera breathes: in close to show a catch, out for a giant held overhead, far out for the first sight of a lair.
      {
        let want = sailZoom, tx2 = 0, tz2 = 0;
        if (cheer) want = cheer.big ? clamp(.75 + cheer.long / 330, 1, 1.75) : .55;
        if (reveal) {
          const t = time - reveal.at;
          const life = reveal.life || 6.5;
          if (t > life) reveal = null;
          else { const k = clamp(t / .6, 0, 1) * clamp((life - t) / 1.2, 0, 1); want = Math.max(want, 1 + k * 1.05); tx2 = (reveal.x - b.x) * .5 * k; tz2 = (reveal.y - b.y) * .5 * k; }
        }
        // A fight with one of the great ones is framed for both: the camera stands back and leans toward it.
        const foe = (state.boss && (state.creatures || []).find(c => c.id === state.boss.id)) || (state.ambush && (state.creatures || []).find(c => c.ambush && c.engaged));
        if (foe && !foe.asleep && !cheer) {
          const d = Math.hypot(foe.x - b.x, foe.y - b.y), k = clamp(1 - (d - 520) / 420, 0, 1);
          want = Math.max(want, 1 + k * clamp(.12 + (foe.size || 300) / 330, .4, maxZoom - 1));
          tx2 += (foe.x - b.x) * .34 * k; tz2 += (foe.y - b.y) * .34 * k;
        }
        // Near the wading elephant the camera stands well back, or only its legs would be seen.
        const giant = !cheer && globalThis.HushTrader && (state.creatures || []).find(c => c.species === 'merchant' && Math.abs(c.x - b.x) < 900 && Math.abs(c.y - b.y) < 900);
        if (giant) {
          const d = Math.hypot(giant.x - b.x, giant.y - b.y), k = clamp(1 - (d - 380) / 480, 0, 1);
          want = Math.max(want, 1 + k * .95);
          tx2 += (giant.x - b.x) * .42 * k; tz2 += (giant.y - b.y) * .42 * k - 60 * k;
        }
        // Let a wheel gesture take over a wide shot until the encounter ends. Ease the pan
        // back toward the boat as the player zooms in so the helm stays on screen.
        framing = Boolean(reveal || (foe && !foe.asleep) || giant);
        if (!framing) encounterZoom = null;
        if (encounterZoom !== null && !cheer) {
          const pan = clamp((encounterZoom - 1) / Math.max(.01, want - 1), 0, 1);
          tx2 *= pan; tz2 *= pan;
          want = encounterZoom;
        }
        if(leap){
          const dx=leap.cx-b.x,dz=leap.cz-b.y;
          want=clamp(.47+Math.hypot(dx,dz)*.00095+state.reel.size*.00055,.55,.86);
          tx2=dx*.52;tz2=dz*.52+10;
        }
        if (state.haul) {
          const dx = state.haul.x - b.x, dz = state.haul.y - b.y;
          want = clamp(.52 + Math.hypot(dx, dz) * .0012, .6, 1.05);
          tx2 = dx * .58; tz2 = dz * .8 + 14;
        }
        // (A long hull is stood further off, so all of it is in the picture.)
        if (yardOn) want = giant ? 1.45 : clamp(.74 + .36 * (globalThis.HushBoats?.byId[shownBoat(state)]?.look?.long || 1), 1.1, 1.75);
        const manual = time < zoomUntil && !yardOn && !leap && !state.haul && !cheer && (!framing || encounterZoom !== null);
        const rate = manual ? 12 : want < zoom ? 3.2 : 2.2;
        const e2 = 1 - Math.exp(-rate * Math.max(dt, .001));
        zoom += (want - zoom) * e2; lookX += (tx2 - lookX) * e2; lookZ += (tz2 - lookZ) * e2;
      }
      const reach = (520 - yv * 290) * zoom, pitch = .93 - yv * .42, flatReach = Math.cos(pitch) * reach;
      // In the yard the boat is the centre of the screen: its shelves and panels stand round it.
      const eyeX = anchorX + (b.x - anchorX) * yv + lookX, eyeZ = anchorZ + (b.y - anchorZ) * yv + lookZ + (zoom < 1 ? (1 - zoom) * 30 : 0);
      camera.position.set(eyeX + Math.sin(around) * flatReach + jx, Math.sin(pitch) * reach, eyeZ + Math.cos(around) * flatReach + jz);
      camera.lookAt(eyeX + jx, yv * (12 + 22 * zoom), eyeZ + jz);   // (the yard looks over the boat, which leaves the top of the screen to its shelves)
      // Behind the opening screen: low and close off the beam, the boat to the right of the words, drifting a little.
      if (titleOn) {
        // The opening: the same sea from twenty-five degrees up, him a third in from the right, islands going back behind.
        const [up, far, lift, shift] = globalThis.__titleCam || [25, 470, 10, 108];
        const turn = b.angle + Math.PI / 2 + Math.sin(time * .06) * .16, rise = up * Math.PI / 180, side = Math.cos(rise) * far;
        const ax = Math.sin(turn), az = -Math.cos(turn);
        const cx = b.x - ax * shift, cz = b.y - az * shift;
        camera.position.set(cx + Math.cos(turn) * side, Math.sin(rise) * far, cz + Math.sin(turn) * side);
        camera.lookAt(cx, lift, cz);
      }
      view.x = anchorX; view.y = anchorZ;
      sun.target.position.set(anchorX, 0, anchorZ - 60);
      // Shadows must not crawl: the shadow camera moves only by whole shadow pixels, and the sun turns in small steps.
      shadowDir.set(Math.round(SUN.x * 240) / 240, Math.round(SUN.y * 240) / 240, Math.round(SUN.z * 240) / 240).normalize();
      {
        const texel = 920 / sun.shadow.mapSize.x, at = sun.target.position;
        shadowSide.set(0, 1, 0).cross(shadowDir).normalize(); shadowUp.copy(shadowDir).cross(shadowSide);
        const u = at.dot(shadowSide), v = at.dot(shadowUp);
        at.addScaledVector(shadowSide, Math.round(u / texel) * texel - u).addScaledVector(shadowUp, Math.round(v / texel) * texel - v);
      }
      sun.position.copy(sun.target.position).addScaledVector(shadowDir, 900);
      sea.position.set(anchorX, 0, anchorZ);
      skirt.position.x = anchorX; skirt.position.z = anchorZ;

      const islandKey = state.islands.map(i => i.id).join() + cityKey(state);
      const snapX = Math.round(anchorX / 160) * 160, snapZ = Math.round((anchorZ - 120) / 160) * 160;
      if (world !== bedWorld || islandKey !== bedIslands || Math.abs(snapX - bedX) > 200 || Math.abs(snapZ - bedZ) > 200) {
        rebuildBed(world, state, snapX, snapZ);
      } else warmBed(world, snapX, snapZ);
      const live = new Set(state.islands.map(i => i.id));
      for (const [id, group] of islandGroups) if (!live.has(id)) { scene.remove(group); group.userData.own.forEach(geometry => geometry.dispose()); islandGroups.delete(id); }
      for (const island of state.islands) if (island.rose !== undefined && islandGroups.has(island.id)) {
        const k = clamp((state.time - island.rose) / 3.5, 0, 1);
        islandGroups.get(island.id).position.y = -46 * (1 - k) * (1 - k);
      }
      for (const island of state.islands) if (!islandGroups.has(island.id)) {
        const group = buildIsland(island);
        extras?.dressIsland(island, group);
        islandGroups.set(island.id, group);
      }
      dock.position.set(state.port.x, 0, state.port.y);

      // The skiff.
      const moving = state.time !== lastVoyageTime;
      lastVoyageTime = state.time;
      const cos = Math.cos(b.angle), sin = Math.sin(b.angle);
      // The hull floats on the swell: it rises with it, pitches along it and rolls across it; it heels into a turn and
      // lifts its bow when it gathers way.
      // On top of the long swell runs a short steep chop, and that is what a small hull feels: it is never still.
      const chop = (x, z) => Math.sin(x * .071 + z * .043 - time * 2.1) * .5 + Math.sin(-x * .052 + z * .083 - time * 1.55) * .42 + Math.sin(x * .12 - z * .1 - time * 2.9) * .16;
      const deep = clamp((Math.abs(bedAt(b.x, b.y)) - 18) / 130, 0, 1), sky = state.weather || {};
      const squall = 1 + shared.uStorm.value * 1.7 + (sky.storm || 0) * .9 + (sky.kind === 'rain' ? (sky.amount || 0) * .35 : 0);
      const way = clamp(speed / 140, 0, 1);
      const heft = (.28 + .62 * deep) * squall;                               // the long swell it can feel here
      const short = .035 + (squall - 1) * .17 + way * way * .17 + deep * .02; // the short chop: next to nothing at rest in calm
      const riseWant = swellAt(b.x, b.y) * (.35 + .65 * Math.min(heft, 1.6)) + chop(b.x, b.y) * short * .8;
      const pitchWant = (swellAt(b.x + cos * 30, b.y + sin * 30) - swellAt(b.x - cos * 30, b.y - sin * 30)) * 3.2 / 60 * 2.2 * heft
        + (chop(b.x + cos * 30, b.y + sin * 30) - chop(b.x - cos * 30, b.y - sin * 30)) * .07 * short * 3.4;
      const rollWant = (swellAt(b.x - sin * 13, b.y + cos * 13) - swellAt(b.x + sin * 13, b.y - cos * 13)) * 3.2 / 26 * 1.8 * heft
        + (chop(b.x - sin * 13, b.y + cos * 13) - chop(b.x + sin * 13, b.y - cos * 13)) * .10 * short * 3.4;
      // It leans out of a hard turn, further the faster it goes.
      const veer = heading === null ? 0 : Math.atan2(Math.sin(b.angle - heading), Math.cos(b.angle - heading)) / Math.max(dt, .016);
      heading = b.angle;
      helm += (clamp(veer, -3, 3) - helm) * Math.min(1, dt * 5);
      const heel = helm * way * .085;
      // The hull is a float on a spring: it overshoots, rocks back, and takes a moment to settle.
      {
        const step = Math.min(Math.max(dt, 0), .034);
        hullPitchV += ((pitchWant - hullPitch) * 34 - hullPitchV * 7.4) * step; hullPitch += hullPitchV * step;
        hullRollV += ((rollWant + heel - hullRoll) * 28 - hullRollV * 6.4) * step; hullRoll += hullRollV * step;
        hullHeaveV += ((riseWant - hullHeave) * 60 - hullHeaveV * 7) * step; hullHeave += hullHeaveV * step;
        if (!Number.isFinite(hullPitch + hullRoll + hullHeave)) { hullPitch = hullRoll = hullPitchV = hullRollV = hullHeaveV = 0; hullHeave = riseWant; }
      }
      handlers = { at: b, haul: state.haul };
      const rise = hullHeave, pitchNow = clamp(hullPitch, -.42, .42), rollNow = clamp(hullRoll, -.5, .5);
      if (moving && !state.sinking && !yardOn) keepLaps(b, cos, sin, speed, dt);
      // The bow comes down on a wave and throws it aside; at speed it shoulders a steady feather of spray.
      if (moving && !state.sinking && !yardOn) {
        if (hullPitchV < -.42 && speed > 34 && time > slapAt) {
          slapAt = time + .5;
          spray(b.x + cos * 27, b.y + sin * 27, 5 + Math.round(speed * .05), 15 + speed * .1, 12, [cos * speed * .35, sin * speed * .35]);
          ripple(b.x + cos * 30, b.y + sin * 30, 26, 1.1, .7);
        }
        if (speed > 78 && time > bowAt) {
          bowAt = time + .09;
          const side = Math.random() < .5 ? 1 : -1;
          spray(b.x + cos * 24 - sin * side * 6, b.y + sin * 24 + cos * side * 6, 1, 9 + speed * .05, 3, [cos * speed * .3 - sin * side * 14, sin * speed * .3 + cos * side * 14]);
        }
      }
      let swing = b.angle - lastAngle;
      swing = Math.atan2(Math.sin(swing), Math.cos(swing));
      lastAngle = b.angle;
      const settle = 1 - Math.exp(-5 * Math.max(dt, .001));
      lean += (clamp(swing / Math.max(dt, .001) * .05, -.22, .22) * clamp(speed / 120, 0, 1) - lean) * settle;
      squat += (clamp((speed - lastSpeed) / Math.max(dt, .001) * .0009, -.07, .09) + clamp(speed / 146, 0, 1) * .025 - squat) * settle;
      lastSpeed = speed;
      skiff.group.rotation.order = 'YXZ';
      gunBoat = b;
      { const k = Math.exp(-7 * Math.max(dt, .001)); recoil.x *= k; recoil.z *= k; }
      skiff.group.position.set(b.x + recoil.x, (rise - .55) * 3.2 - .4, b.y + recoil.z);
      drawReload(state, b);
      skiff.group.rotation.set(rollNow + lean, -b.angle, pitchNow + squat);
      if (shotQueue.length && (shotQueue[0].startsWith('animal:') ? time > shotAt : yardOn && yardView > .9)) { shotAt = time + .12; developShot(state); }
      dressBoat(state);
      drawLive(dt);
      {
        const crew = skiff.crew, wear = state.look || {};
        if (crew.hero) heroFrame(triedState(state), crew, wear, b, cos, sin, speed, dt);
        else {
        crew.dress?.(state);
        if (wornGold) crew.hat.material.color.set('#f0c040');
        const style=globalThis.HushWorld.rodStyle(state);
        rod.material.color.set(['#7a5632','#9a6a3a','#c8923a','#3a4a6a','#e8e2d0'][style-1]);
        rod.scale.set(1+style*.12,1+style*.06,1+style*.12);
        const home = crew.figure.userData.homeY ??= crew.figure.position.y;
        let lift = 0;
        if (cheer) {
          const t = time - cheer.at;
          if (t > cheer.life) { if (cheer.model) { scene.remove(cheer.model.group); cheer.model.dispose(); } cheer = null; }
          else {
            const up = clamp(t / .3, 0, 1) * clamp((cheer.life - t) / .35, 0, 1), pop = up * (1 + Math.max(0, .3 - t) * .8);
            lift = up * (5 + Math.abs(Math.sin(t * 9)) * 2.2 * clamp(1.6 - t, 0, 1));
            if (cheer.model) {
              // Held out to whoever is watching: side-on for a fish, back-up for a crab; a giant goes over his head and he staggers.
              crew.figure.getWorldPosition(handAt);
              const g = cheer.model.group, sway = cheer.big ? Math.sin(t * 2.6) * .12 : Math.sin(t * 5) * .06;
              g.scale.setScalar(cheer.long * pop);
              g.position.set(handAt.x + (cheer.big ? Math.sin(t * 2.6) * 5 : 0), handAt.y + lift + (cheer.big ? 34 + cheer.long * .16 : 36) + Math.sin(t * 5) * 1.2, handAt.z + (cheer.big ? 0 : 4));
              g.rotation.order = 'YXZ';
              g.rotation.set(cheer.flat ? .55 : -.7, (cheer.big ? .25 : 0) + Math.sin(t * 1.7) * .12, sway);
              cheer.model.update(dt, { pace: 70, turn: Math.sin(t * 11) * 2.4, size: 30, time, hooked: true });
            }
          }
        }
        // Showing a catch, he turns to whoever is watching and tips the hat back: for a moment the mask is seen.
        {
          const show = cheer ? clamp((time - cheer.at) / .35, 0, 1) * clamp((cheer.life - (time - cheer.at)) / .4, 0, 1) : 0;
          let yaw = b.angle - Math.PI / 2; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
          crew.top.rotation.order = 'YZX'; crew.top.scale.setScalar(1 + show * .35);
          crew.top.rotation.set(0, yaw * show, show * 1.02 + Math.sin(time * 1.3) * .03);
          const swing = clamp(speed / 140, 0, 1);
          crew.charms.forEach((hang, k) => { hang.rotation.set(Math.sin(time * 2.3 + k * 1.7) * (.1 + swing * .3), 0, Math.cos(time * 1.9 + k * 2.3) * (.1 + swing * .3)); });
        }
        crew.figure.position.y = home + lift;
        crew.figure.scale.y = 1 + (lift > 0 ? .22 : 0);
        const high = lift > 0 && (!cheer || cheer.big);
        crew.arms.forEach((arm, i) => { arm.rotation.z = high ? -1.2 : lift > 0 ? -.1 : 1.15; arm.position.y = high ? 17 : lift > 0 ? 15 : 12.6; arm.position.x = lift > 0 ? 0 : -4.2; });
        }
      }
      mast.visible = Boolean(state.gear.sail) && plainRig;
      launcher.visible = Boolean(state.gear.cannon);
      dressGun(triedState(state).gear.cannon | 0 || 1);
      if (mountSwim) { const riding = globalThis.HushBoats?.byId[shownBoat(state)]?.look || {}; mountSwim.update(dt, { pace: riding.still ? 0 : speed, turn: swing / Math.max(dt, .001), size: riding.mountSize || 150, time }); }
      if (stacks.length && time > smokeAt) {
        smokeAt = time + .26;
        const puff = smoke.find(item => item.age >= item.life);
        if (puff) {
          const at = stacks[Math.floor(Math.random() * stacks.length)];
          Object.assign(puff, { age: 0, life: 2.3, x: b.x + cos * at, z: b.y + sin * at });
        }
      }
      for (const puff of smoke) {
        puff.age += dt;
        const t = puff.age / puff.life;
        puff.mesh.visible = t < 1;
        if (t >= 1) continue;
        puff.mesh.position.set(puff.x - t * 16, 32 + t * 40, puff.z + t * 9);
        puff.mesh.scale.setScalar(5 + t * 17);
        puff.mesh.material.opacity = .5 * (1 - t);
      }
      if (state.wearing?.halo && speed > 20 && time > sparkAt) {
        sparkAt = time + .3;
        ripple(b.x - cos * 46 + (Math.random() - .5) * 20, b.y - sin * 46 + (Math.random() - .5) * 20, 9, 1.4, 1);
      }
      if (state.sinking) {
        // Going down: she rolls onto her side, lifts her bow and slides under.
        const t = clamp(1 - state.wrecked / 4.4, 0, 1);
        skiff.group.position.y -= t * t * 52;
        skiff.group.rotation.x += Math.min(1.3, t * 2.2);
        skiff.group.rotation.z += t * .55;
        if (t > .55) flashDark = Math.max(flashDark, (t - .55) / .45);
        if (time > wakeAt) { wakeAt = time + .35; ripple(b.x, b.y, 40 + t * 40, 1.6, .9); }
      }
      {
        dread = state.dread ?? 0;
        shared.uStorm.value = dread * dread * (3 - 2 * dread) * .9;
        paint.uniforms.uDread.value = dread;
        {
          // Motion blur only while the Lamplighter sprints (Shift), and soft: the far edge of the frame streaks a little.
          const sprinting = Boolean((state.dash && state.dash.t > 0) || (state.sprint && state.sprint.on)), want = sprinting ? .34 : 0, step = clamp(time - rushAt, 0, .1);
          rushAt = time;
          rushNow += (want - rushNow) * Math.min(1, step * (want > rushNow ? 5 : 4));
          rushA.set(b.x, 0, b.y).project(camera); rushB.set(b.x + b.vx * .1, 0, b.y + b.vy * .1).project(camera);
          const rx = rushB.x - rushA.x, ry = rushB.y - rushA.y, rl = Math.hypot(rx, ry);
          paintUniforms.uRush.value.set(0, 0);   // the owner: blur belongs to the fleeing animal only, never the whole frame
          // The three fastest animals in sight (gathered by the swimmer loop last frame) trail a streak along their own path.
          bolters.sort((p, q) => q.pace - p.pace);
          for (let i = 0; i < 3; i++) {
            const m = bolters[i], a = paintUniforms.uSmear.value[i], c = paintUniforms.uSmearB.value[i];
            if (!m) { paintUniforms.uSmearR.value.setComponent(i, 0); continue; }
            const tx = m.x - Math.cos(m.angle) * m.long * .3, ty = m.y - Math.sin(m.angle) * m.long * .3;     // start at the tail, not the nose
            rushA.set(tx, -m.deep, ty).project(camera); const ax = rushA.x * .5 + .5, ay = rushA.y * .5 + .5, az = rushA.z;
            rushA.set(m.x1 - (m.x - tx), -m.deep, m.y1 - (m.y - ty)).project(camera); const bx = rushA.x * .5 + .5, by = rushA.y * .5 + .5;
            rushA.set(m.x2 - (m.x - tx), -m.deep, m.y2 - (m.y - ty)).project(camera); const cx = rushA.x * .5 + .5, cy = rushA.y * .5 + .5;
            rushB.set(tx + Math.sin(m.angle) * m.long * .5, -m.deep, ty - Math.cos(m.angle) * m.long * .5).project(camera);
            const wide = Math.hypot((rushB.x * .5 + .5 - ax) * camera.aspect, rushB.y * .5 + .5 - ay) * .55;
            // Kept small and local: a trail longer than a fifth of the screen, or one whose points fall outside the frame, is not drawn.
            const asp = camera.aspect, span = Math.hypot((bx - ax) * asp, by - ay) + Math.hypot((cx - bx) * asp, cy - by);
            const sane = Math.abs(az) < 1 && span < .55 && span > .004 && [ax, ay, bx, by, cx, cy].every(v => v > -.1 && v < 1.1);
            a.set(ax, ay, bx, by); c.set(cx, cy, Math.min(wide, .03), 0);
            paintUniforms.uSmearR.value.setComponent(i, sane ? clamp((m.pace - 70) / 90, 0, 1) * m.show * .8 : 0);
          }
          bolters.length = 0;
        }
        paintUniforms.uBloom.value = .55 + dread * .5;   // a fight glows: what burns on a boss carries further
        // One day lasts nine minutes; a quarter of it is night.
        const hour = Number.isFinite(HOUR) ? HOUR : titleOn ? .24 : (time / 540 + .14) % 1, sky = paint.uniforms.uSky.value;
        const keys = [[0, 1, 1, 1, 0], [.50, 1, 1, 1, 0], [.60, 1.10, .97, .82, 0], [.67, 1.08, .84, .84, .25], [.72, .96, .92, 1.04, 1], [.90, .96, .92, 1.04, 1], [.95, 1.08, .90, .90, .3], [1, 1, 1, 1, 0]];
        let k0 = keys[0], k1 = keys[1];
        for (let i = 1; i < keys.length; i++) if (hour <= keys[i][0]) { k0 = keys[i - 1]; k1 = keys[i]; break; }
        const kt = clamp((hour - k0[0]) / Math.max(1e-4, k1[0] - k0[0]), 0, 1), ks = kt * kt * (3 - 2 * kt);
        sky.set(k0[1] + (k1[1] - k0[1]) * ks, k0[2] + (k1[2] - k0[2]) * ks, k0[3] + (k1[3] - k0[3]) * ks);
        paint.uniforms.uNight.value = (k0[4] + (k1[4] - k0[4]) * ks) * (1 - pale) * (yardOn ? .4 : 1);
        // A strange place turns the hour its own way, whatever the day is doing.
        const air = realmFx ? realmFx.mood(state) : null;
        if (air) paint.uniforms.uNight.value += (1 - paint.uniforms.uNight.value) * air.night;
        paintUniforms.uAbyss.value = air ? air.abyss * (yardOn ? .5 : 1) : 0;
        projector.set(b.x, 8, b.y).project(camera);
        paintUniforms.uPoolAt.value.set(projector.x * .5 + .5, projector.y * .5 + .5);
        paint.uniforms.uSpan.value = 1.15 * zoom;
        paint.uniforms.uDrift.value.set(-time * .008, -time * .006);
        nightNow = paint.uniforms.uNight.value;
        {
          // The sun engine. One sun for everything: where it stands (the hour; lower over the ice), how much of it gets through
          // (cloud, storm, ash, fear) and what colour it is (white high up, gold going down, a pale moon at night). The light
          // itself, every shadow, the sparks and sheen on the water, the light nets on the bed and the shafts all read it.
          const sm = (a, c, x) => { const k = clamp((x - a) / (c - a), 0, 1); return k * k * (3 - 2 * k); };
          const day = ((hour + .06) % 1) / .75;      // 0 at sunrise, 1 at sunset; past 1 it is night
          const cl = climesAt(b.x, b.y) || [], sky2 = state.weather || {};
          const wet = ['rain', 'snow', 'ash', 'mist'].includes(sky2.kind) ? (sky2.amount || 0) * .55 : 0;
          const cover = clamp(Math.max(dread * .8, sky2.storm || 0, wet) + (cl[0] || 0) * .4, 0, 1);
          let el, az, power, cr, cg, cb;
          if (day <= 1) {
            el = (16 + 40 * Math.sin(Math.PI * day)) * (1 - (cl[3] || 0) * .35) * Math.PI / 180; az = Math.PI * (.12 + .76 * day);
            power = sm(0, .07, day) * sm(1, .93, day);
            const high = sm(.28, .85, el);
            cr = 1; cg = .60 + .33 * high; cb = .30 + .50 * high;
          } else {
            const n = (day - 1) * 3;
            el = 50 * Math.PI / 180; az = Math.PI * (.62 + .1 * n); power = .30 * sm(0, .18, n) * sm(1, .82, n);
            cr = .62; cg = .76; cb = 1;
          }
          const through = power * (1 - cover * .8) * (1 - (air ? air.sunOff : 0));
          SUN.set(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el));
          const sinT = Math.cos(el) / 1.33, tanT = sinT / Math.sqrt(1 - sinT * sinT);
          shared.uSunDown.value.set(Math.cos(az) * tanT, -Math.sin(az) * tanT, through);
          shared.uSunTint.value.set(cr, cg, cb, through);
          paintUniforms.uSunAmt.value = through;
          sun.color.setRGB(cr, .5 + cg * .5, .35 + cb * .5, T.SRGBColorSpace);
          sun.intensity = 4.1 * (day <= 1 ? .62 + .38 * through : .8);
          if (sun.shadow && 'intensity' in sun.shadow) sun.shadow.intensity = clamp(day <= 1 ? through * 1.6 : through * 3, 0, 1);
          {
            const h = Number.isFinite(HOUR) ? HOUR : titleOn ? .24 : (time / 540 + .14) % 1;
            let i = 1; while (i < AIR.length - 1 && h > AIR[i][0]) i++;
            const u = AIR[i - 1], v = AIR[i], s = clamp((h - u[0]) / (v[0] - u[0]), 0, 1);
            hemi.color.copy(u[1]).lerp(v[1], s); hemi.groundColor.copy(u[2]).lerp(v[2], s);
          }
          globalThis.__sunNow = { day, el, az, through, cover };
        }
      }
      extras?.update(state, speciesInfo(), time, dt, anchorX, anchorZ, world);
      const effort = titleOn ? 1 : moving ? clamp((speed - 14) / 66, 0, 1) : 0;
      const sailing = state.gear.sail ? clamp((speed - 110) / 55, 0, 1) : 0;
      rowPower += ((state.line ? 0 : effort * (1 - sailing)) - rowPower) * (1 - Math.exp(-7 * dt));
      const before = rowPhase;
      // Sprinting, he digs in: nearly twice the stroke rate, and the blade throws water.
      const hardRow = state.sprint && state.sprint.on ? 1 : 0;
      rowPhase += dt * (3.4 + speed * .016) * (1 + hardRow * .85) * Math.min(1, rowPower * 3);
      if (hardRow && Math.random() < dt * 9) spray(b.x - Math.cos(b.angle) * 30 + (Math.random() - .5) * 14, b.y - Math.sin(b.angle) * 30 + (Math.random() - .5) * 14, 4, .9, 9, 0);
      const crew = skiff.crew;
      const sweep = Math.sin(rowPhase) * .55 * rowPower;
      if (!crew.hero) {
      crew.scull.rotation.set(Math.cos(rowPhase) * .5 * rowPower, sweep, 0);
      crew.figure.rotation.set(0, sweep * .35, -.08 - rowPower * .10 + Math.cos(rowPhase) * .05 * rowPower);
      }
      crew.lantern.rotation.set(-(rollNow + lean) * 1.6 + Math.sin(time * 1.7) * .08, 0, -(pitchNow + squat) * 1.6 + Math.sin(time * 1.3) * .06);
      crew.birdHead.rotation.y = Math.sin(time * .6) * .9 + Math.sin(time * 2.3) * .15;
      if (!crew.hero) {
        // The scarf streams behind on the wind of the boat's own way, and hangs when it stops.
        const at = crew.scarf.geometry.attributes.position;
        const way = clamp(speed / 120, 0, 1);
        for (let k = 0; k <= 9; k++) {
          const flutter = Math.sin(time * (4 + way * 5) - k * .85) * k * (.18 + way * .45);
          const x = crew.figure.position.x - 3 - k * (.9 + way * 3.4);
          const y = 22 - k * (2.0 - way * 1.7) + Math.cos(time * 3.1 - k * .7) * k * .12;
          const row = (9 - k) * 2;
          at.setXYZ(row, x, y + .6, flutter + 2.6);
          at.setXYZ(row + 1, x, y - .6, flutter - 2.6);
        }
        at.needsUpdate = true;
        crew.scarf.geometry.computeVertexNormals();
      }
      if (rowPower > .2 && Math.floor(rowPhase / Math.PI) > Math.floor(before / Math.PI)) {
        const lx = -62, lz = Math.sin(rowPhase) > 0 ? 10 : -10;
        if (crew.hero && !heroSwim) { crew.hero.bladeTip.getWorldPosition(handAt); ripple(handAt.x, handAt.z, 20, 1.3, .75); }
        else ripple(b.x + cos * lx - sin * lz, b.y + sin * lx + cos * lz, 22, 1.4, .7);
      }
      layWake(b, cos, sin, moving ? speed : 0, dt);
      // A current shows itself: streaks of foam slide past on it.
      const drift = state.drift || { x: 0, y: 0 };
      const flowing = Math.hypot(drift.x, drift.y);
      if (flowing > 10 && time > driftAt) {
        driftAt = time + clamp(5 / flowing, .03, .2);
        const a = randomAt(time * 31, 7) * TAU, d = 40 + randomAt(time * 17, 3) * 300;
        shed(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * .8, drift.x * 1.5, drift.y * 1.5, Math.atan2(drift.y, drift.x),
          16 + flowing * .16, 1.8, clamp(flowing / 110, .25, .8));
      }
      {
        let n = 0;
        for (const streak of streaks) {
          streak.age += dt;
          const t = streak.life ? streak.age / streak.life : 1;
          if (t >= 1) { streakFade.array[n] = 0; dummy.scale.setScalar(0); dummy.position.set(0, -50, 0); }
          else {
            const slow = Math.exp(-streak.age * .9);
            streak.x += streak.vx * slow * dt;
            streak.z += streak.vz * slow * dt;
            dummy.position.set(streak.x, .32, streak.z);
            dummy.rotation.set(0, -streak.turn, 0);
            dummy.scale.set(streak.length * (1 + t * 1.1), 1, 3.2 + t * 2.4);
            streakFade.array[n] = streak.strength * Math.sin(Math.PI * Math.min(1, t * 6) * .5) * (1 - t) ** 1.4;
          }
          dummy.updateMatrix();
          streakMesh.setMatrixAt(n++, dummy.matrix);
        }
        dummy.scale.setScalar(1);
        streakMesh.instanceMatrix.needsUpdate = true;
        streakFade.needsUpdate = true;
      }
      if (moving && speed > 12 && time > wakeAt) {
        wakeAt = time + clamp(52 / speed, .3, .9);
        ripple(b.x - cos * 40, b.y - sin * 40, 26 + speed * .16, 1.6, clamp(speed / 200, .15, .45), 8);
      }

      // Water events.
      for (const e of pendingEvents) {
        if (e.type === 'spot') { ripple(e.x, e.y, 70, 1.8, 1); ripple(e.x, e.y, 40, 1.4, 1, .25); }
        if (e.type === 'hunt') { ripple(e.x, e.y, 46, 1.2, 1); sandPuff(e.x, -3, e.y, 30, 1); }
        if (e.type === 'pickup') ripple(e.x, e.y, 30, 1.1, .9);
        if (e.type === 'cast' && state.line) {
          castFlight = { line: state.line, at: time, wind: .52, duration: .52 + .3 + Math.min(.3, Math.hypot(e.x - b.x, e.y - b.y) * .0008) };
          { const sw = globalThis.HushTackle?.swing?.(state.worn?.rod || 'reed'), hero = skiff.crew.hero;
            if (hero && sw) tackleEffect('castTrail', sw.trail?.color || sw.lineColor || '#f4ecd4', { follow: hero.rodTip, width: sw.trail?.width || 1.6, life: sw.trail?.life || .5 }); }
        } else if (e.type === 'harpoon' && Number.isFinite(e.fromX)) {
          // The throw is drawn back first: the iron leaves his hand when the arm comes through.
          harpoon = { ...e, at: time + .44, thrown: true };
        } else if (e.type === 'strike' && e.kind === 'iron') {
          // Another iron into what is towing the boat: the throw, then blood-dark water and spray where it lands.
          volley.push({ at: time, ox: (Math.random() - .5) * 30, oz: (Math.random() - .5) * 30, x0: e.fromX + (Math.random() - .5) * 14, z0: e.fromY + (Math.random() - .5) * 14, hit: false });
          if (volley.length > 18) volley.shift();
          heroAct = { pose: 'harpoon', at: time - .3, life: .5, x: e.x, y: e.y };
        } else if (e.type === 'haul') {
          if (e.stage === 'surge' || e.stage === 'start') { spray(e.x, e.y, 22, 1.3, 26, 0); ripple(e.x, e.y, 70, 1.6, 1); }
          if (e.stage === 'dive') { ripple(e.x, e.y, 50, 1.8, .9); sandPuff(e.x, -4, e.y, 30, 1.2); }
        } else if (!['fire', 'splash', 'net', 'dig', 'excavate'].includes(e.type)) {
          const big = e.type === 'catch' || e.type === 'boss' || e.type === 'wreck';
          ripple(e.x, e.y, big ? 70 : 36, big ? 2 : 1.4, .9);
          if (big || e.type === 'bite') ripple(e.x, e.y, big ? 44 : 22, 1.1, .9);
        }
      }
      pendingEvents.length = 0;
      for (const ring of rings) ring.age += dt;
      const ringUniform = sea.material.uniforms.uRings.value;
      rings.forEach((ring, i) => {
        const t = ring.life ? ring.age / ring.life : 1;
        if (t >= 1) ringUniform[i].set(0, 0, 0, 0);
        else ringUniform[i].set(ring.x, ring.z, (ring.start || 0) + ring.reach * (1 - (1 - t) ** 2), ring.strength * (1 - t) ** 1.3);
      });

      // Line, rod and float.
      const line = state.line;
      fishingStrand.visible = float.visible = rod.visible = false;
      if (castFlight && (castFlight.line !== line || line?.phase !== 'waiting')) castFlight = null;
      if (line) {
        const hero = skiff.crew.hero;
        rod.visible = !hero;
        let tipX = b.x + cos * 3, tipZ = b.y + sin * 3, tipY = 41;
        if (hero) { hero.rodTip.getWorldPosition(handAt); tipX = handAt.x; tipY = handAt.y; tipZ = handAt.z; }
        const flight = castFlight ? clamp((time - castFlight.at - (castFlight.wind || 0)) / (castFlight.duration - (castFlight.wind || 0)), 0, 1) : 1;
        if (castFlight && flight >= 1) { ripple(line.x, line.y, 30, 1.3, .95); ripple(line.x, line.y, 16, .9, .9); castFlight = null; }
        const biting = line.phase === 'bite', towing = line.phase === 'towing';
        const nibble = line.phase==='waiting' ? Math.max(0,1-Math.abs(line.biteAt-line.elapsed-1.25)*2) : 0;
        const jig = nibble*Math.sin(time*19)*1.65 + Math.sin(time * (biting ? 17 : towing ? 9 : 2.6)) * (biting ? 2.2 : towing ? 1.3 : .6);
        const fx = tipX + (line.x - tipX) * flight, fz = tipZ + (line.y - tipZ) * flight;
        const fy = leap ? leap.y : castFlight ? tipY * (1 - flight) + Math.sin(Math.PI * flight) * 30 : jig * .5 - (biting ? 1.2 : 0);
        float.position.set(fx, fy, fz);
        float.rotation.z = Math.sin(time * 2.1) * (biting ? .5 : .12) + nibble*.22;
        float.visible = !leap;
        const feel = state.reel ? reelFeel(state.reel) : null;
        const sag = feel ? feel.slip * 9 + Math.sin(time * 57) * (.25 + .5 * feel.near + 1.8 * feel.yank) : towing || castFlight ? 1 : biting ? 3 : 10;
        hang(fishingStrand, tipX, tipY, tipZ, leap?.x??fx, fy + 2.6, leap?.z??fz, sag);
        if (!leap && !castFlight && time > floatAt) {
          floatAt = time + (biting ? .32 : nibble ? .38 : towing ? .5 : 1.25);
          ripple(line.x, line.y, biting ? 22 : 15, biting ? .8 : 1.3, biting ? .95 : .6);
        }
      }
      // A line out to treasure: rod tip to whatever it has hold of, humming as it comes.
      if (!line && state.salvage) {
        const job = state.salvage, hero = skiff.crew.hero;
        let tipX = b.x + cos * 3, tipZ = b.y + sin * 3, tipY = 41;
        if (hero) { hero.rodTip.getWorldPosition(handAt); tipX = handAt.x; tipY = handAt.y; tipZ = handAt.z; }
        fishingStrand.visible = true;
        hang(fishingStrand, tipX, tipY, tipZ, job.x, job.float ? 3 : job.egg ? (eggBodies.get(job.id)?.group.position.y ?? -4) : -4, job.y, 2 + Math.sin(time * 14) * .8);
        if (time > floatAt) { floatAt = time + .45; ripple(job.x, job.y, 24, 1, .8); }
      }
      if (!line && cheer?.model && cheer.taut && cheer.pos && time < cheer.at && skiff.crew.hero) {
        skiff.crew.hero.rodTip.getWorldPosition(handAt);
        fishingStrand.visible = true;
        hang(fishingStrand, handAt.x, handAt.y, handAt.z, cheer.pos.x, cheer.pos.y, cheer.pos.z, .4);
      }
      towStrand.visible = false;
      if (state.tow) hang(towStrand, b.x - cos * 34, 7, b.y - sin * 34, state.tow.x, -3, state.tow.y, 4);
      if (state.haul) {
        // The rope from the bow to the animal: bar-taut while it surges, slack when the boat runs with it; white water where it cuts in.
        const h = state.haul, taut = clamp(h.rope ?? .5, 0, 1);
        hang(towStrand, b.x + cos * 30, 9, b.y + sin * 30, h.x, -2, h.y, (1 - taut) * 14 + 1);
        if (time > haulAt) { haulAt = time + (h.phase === 'surge' ? .12 : .3); spray(h.x, h.y, h.phase === 'surge' ? 5 : 2, .8, 14, 0); if (h.phase !== 'dive') ripple(h.x, h.y, 26, 1, .7); }
      }
      harpoonStrand.visible = false;
      { const hauled = (state.frogs || []).find(f => f.mood === 'caught'); if (hauled) { towStrand.visible = true; hang(towStrand, b.x + cos * 26, 10, b.y + sin * 26, hauled.x, 6 + hauled.z, hauled.y, 3); } }
      runTackleFx(dt);
      for (const m of flyers.values()) m.group.visible = false;
      {
        const h = state.haul;
        if (!h) { if (volleyKey !== null) { volleyKey = null; volley = []; haulSeen = 0; } }
        else volleyKey = h.id;
        volley.forEach((v, i) => {
          if (!h) return;
          const fly = flyer(heroHarp + '#' + i);
          if (!fly) return;
          const age = time - v.at, k = clamp(age / .17, 0, 1), x1 = h.x + v.ox, z1 = h.y + v.oz;
          flyDir.set(x1 - v.x0, -14 - 26 * k, z1 - v.z0).normalize();
          fly.group.position.set(v.x0 + (x1 - v.x0) * k, 16 - 12 * k + Math.sin(Math.PI * k) * 12 + (k >= 1 ? Math.sin(time * 19 + i) * .8 : 0), v.z0 + (z1 - v.z0) * k);
          fly.group.quaternion.setFromUnitVectors(flyUp, flyDir);
          fly.group.scale.setScalar(.72); fly.group.visible = true;
          fly.update(dt, { time, bend: 0, strain: 0, glow: 1 });
          if (k >= 1 && !v.hit) { v.hit = true; spray(x1, z1, 16, 1.3, 20, 0); ripple(x1, z1, 46, 1.2, .95); shake = Math.max(shake, 1.3 + Math.min(1.8, volley.length * .12)); haulPop = 1; }
        });
        haulPop *= Math.exp(-7 * dt);
      }
      if (harpoon) {
        const age = time - harpoon.at;
        if (age > .64) harpoon = null;
        else if (age >= 0) {
          // The iron itself, point first, with a streak behind it and a burst where it lands.
          const fly = flyer(heroHarp), sw = globalThis.HushTackle?.swing?.(heroHarp), k = Math.min(1, age / .2);
          if (fly) {
            const x0 = harpoon.fromX, z0 = harpoon.fromY, x1 = harpoon.x, z1 = harpoon.y;
            flyDir.set(x1 - x0, -10 - 8 * k, z1 - z0).normalize();
            fly.group.position.set(x0 + (x1 - x0) * k, 12 - 10 * k + Math.sin(Math.PI * k) * 6, z0 + (z1 - z0) * k);
            fly.group.quaternion.setFromUnitVectors(flyUp, flyDir);
            if (sw?.spinRate && k < 1) fly.group.rotateY(age * sw.spinRate);
            fly.group.scale.setScalar(.95); fly.group.visible = k < 1 || harpoon.hit;
            fly.update(dt, { time, bend: 0, strain: 0, glow: 1 });
            if (!harpoon.trailed) { harpoon.trailed = true; tackleEffect('throwTrail', sw?.trail?.color || '#f4ecd4', { follow: fly.group, width: sw?.trail?.width || 2, life: sw?.trail?.life || .4 }); }
            if (k >= 1 && !harpoon.burst) { harpoon.burst = true; const im = sw?.impact || {}; tackleEffect('impact', im.color || '#f4ecd4', { at: [x1, 2, z1], count: im.count || 10, ring: im.ring || 30, flash: im.flash ?? .8 }); if (harpoon.hit) spray(x1, z1, 14, 1.2, 16, 0); }
          }
          const t = Math.min(1, age / .2);
          hang(harpoonStrand, harpoon.fromX, 12, harpoon.fromY, harpoon.fromX + (harpoon.x - harpoon.fromX) * t, 2,
            harpoon.fromY + (harpoon.y - harpoon.fromY) * t, Math.max(0, age - .2) * 18);
          if (harpoon.hit && !harpoon.splashed && age >= .2) { ripple(harpoon.x, harpoon.y, 40, 1.4, .95); harpoon.splashed = true; }
        }
      }

      {
        const age = time - emoteAt, pop = age < 1.9 ? Math.min(1, age / .12) * clamp((1.9 - age) / .3, 0, 1) : 0;
        emote.visible = pop > 0;
        if (pop > 0) {
          const s = 26 * (pop + Math.max(0, .25 - age) * 1.6);
          emote.scale.set(s, s, 1);
          emote.position.set(b.x - cos * 23, 46 + Math.sin(age * 9) * Math.max(0, 1 - age) * 3 + age * 3, b.y - sin * 23);
        }
        // Each water has its own light. The grade drifts toward the water under the keel.
        const want = TINTS[FORCED || state.biome] || TINTS.shelf, tint = paint.uniforms.uTint.value, ease = 1 - Math.exp(-dt * .35);
        tint.set(tint.x + (want[0] - tint.x) * ease, tint.y + (want[1] - tint.y) * ease, tint.z + (want[2] - tint.z) * ease);
        {
          const now = new Set();
          for (const h of state.hazards || []) { now.add(h.id); danger(h); }
          for (const [id, d] of dangers) if (!now.has(id)) { scene.remove(d.group); d.edge.material.dispose(); d.fill.material.dispose(); d.own.forEach(g => g.dispose()); dangers.delete(id); }
        }
        // Lairs stand where the world put them; the sea goes white round the gate.
        {
          const here = new Set(); let near = 0, moodNear = 0, mood = null;
          const hasLair = (kind) => kind === 'gate' || kind === 'watchers' || Boolean(globalThis.HushLairs?.has?.(kind));
          for (const mark of state.landmarks || []) {
            const d = Math.hypot(mark.x - b.x, mark.y - b.y), lairish = hasLair(mark.kind) || mark.kind === 'metropolis';
            // First sight of a lair: the camera pulls right back for a few seconds to show the place.
            if (lairish) { if (d < (mark.kind === 'gate' ? 560 : 430) && !seenLairs.has(mark.id) && !state.boss) { seenLairs.add(mark.id); reveal = { at: time, x: mark.x, y: mark.y }; } else if (d > 1100) seenLairs.delete(mark.id); }
            if (!hasLair(mark.kind)) continue;
            if (mark.kind === 'gate') near = Math.max(near, clamp(1 - (d - 420) / 1700, 0, 1));
            if (d > 2700 || !globalThis.HushLairs) continue;
            here.add(mark.id);
            let lair = lairs.get(mark.id);
            if (!lair) {
              lair = globalThis.HushLairs.build(T, mark.kind, Math.abs(Math.round(mark.x * 7 + mark.y * 13)) % 9973, mark.kind === 'gate' || mark.kind === 'watchers' ? undefined : (m) => aquatic(m, { rock: false }));
              lair.group.position.set(mark.x, 0, mark.y); lair.group.rotation.y = -(mark.angle || 0); lair.group.scale.setScalar((mark.scale || 1) * (mark.kind === 'gate' ? .42 : 1));
              scene.add(lair.group); lairs.set(mark.id, lair);
            }
            {
              // The place answers to the boat and to what sleeps in it: lights flare when it wakes, go out when it is dead.
              const reach = (lair.radius || 400) * (lair.group.scale.x || 1), close = clamp(1 - (d - reach * .5) / (reach * 2.4), 0, 1);
              const keeper = (state.creatures || []).find(c => c.id === mark.id + '/boss' || (speciesInfo()[c.species]?.boss && Math.hypot(c.x - mark.x, c.y - mark.y) < 260));
              lair.update(dt, time, { near: close, awake: keeper && !keeper.asleep ? 1 : 0, slain: Boolean(state.slain?.[mark.id] || state.slain?.[mark.id + '/boss']) });
              if (lair.mood && close > moodNear) { moodNear = close; mood = lair.mood; }
            }
          }
          lairMood.near += (moodNear - lairMood.near) * (1 - Math.exp(-dt * .7));
          if (mood) lairMood.mood = mood;
          {
            const m = lairMood.mood, k = lairMood.near * lairMood.near * (3 - 2 * lairMood.near), fog = paint.uniforms.uFog.value;
            if (m?.fog) fog.set(m.fog[0], m.fog[1], m.fog[2]);
            paint.uniforms.uFogAmt.value = m?.fog ? k * clamp(m.fogAmount ?? .5, 0, 1) : 0;
            const mood = paint.uniforms.uMood.value;
            if (m?.tint) mood.set(1 + (m.tint[0] - 1) * k, 1 + (m.tint[1] - 1) * k, 1 + (m.tint[2] - 1) * k); else mood.set(1, 1, 1);
          }
          {
            // Haze belongs to the hour: a rose dawn lies thickest, dusk goes magenta, the small hours blue; noon is clear.
            const h = Number.isFinite(HOUR) ? HOUR : titleOn ? .24 : (time / 540 + .14) % 1;
            const haze = [[0, .92, .76, .78, .24], [.10, .90, .90, .92, 0], [.56, 1, .80, .60, 0], [.66, .86, .48, .62, .2], [.76, .30, .40, .68, .14], [.88, .28, .42, .62, .24], [.95, .86, .62, .74, .34], [1, .92, .76, .78, .24]];
            let i = 1; while (i < haze.length - 1 && h > haze[i][0]) i++;
            const u = haze[i - 1], v = haze[i], s = clamp((h - u[0]) / Math.max(1e-4, v[0] - u[0]), 0, 1), thick = (u[4] + (v[4] - u[4]) * s) * .7;
            if (thick > paint.uniforms.uFogAmt.value) { paint.uniforms.uFog.value.set(u[1] + (v[1] - u[1]) * s, u[2] + (v[2] - u[2]) * s, u[3] + (v[3] - u[3]) * s); paint.uniforms.uFogAmt.value = thick; }
          }
          if (realmFx) {
          const air = realmFx.update(dt, { state, world, time, camera, height: renderer.domElement.height });
          if (air && air.fogAmt > paint.uniforms.uFogAmt.value) { paint.uniforms.uFog.value.set(air.fog[0], air.fog[1], air.fog[2]); paint.uniforms.uFogAmt.value = air.fogAmt; }
          if (air && air.id === 'night') paint.uniforms.uFogAmt.value *= 1 - air.abyss;
        }
        for (const [id, lair] of lairs) if (!here.has(id)) { scene.remove(lair.group); lair.dispose(); lairs.delete(id); }
          pale += (near * near * (3 - 2 * near) - pale) * (1 - Math.exp(-dt * .6));
          paint.uniforms.uPale.value = pale;
          if (weather) {
            const sky = state.weather || {}, water = FORCED || state.biome;
            let kind = sky.kind && sky.kind !== 'clear' ? sky.kind : null, amount = sky.amount || 0;
            if (!state.weather) { const by = { ice: ['snow', .7], volcano: ['ash', .6], marsh: ['fireflies', .5], mangrove: ['rain', .5], reef: ['petals', .22], kelp: ['leaves', .2] }[water]; if (by) { kind = by[0]; amount = by[1]; } }
            if (lairMood.mood?.weather && lairMood.mood.weather !== 'clear' && lairMood.near > .15) { kind = lairMood.mood.weather; amount = Math.max(amount, .25 + lairMood.near * .6); }
            if (pale > .06) { kind = 'mist'; amount = Math.max(.3, pale); }
            weather.update(dt, { focus: { x: b.x, z: b.y }, kind, amount, wind: sky.wind || [.8, .3], storm: sky.storm || 0 });
            paint.uniforms.uFlash.value = weather.flash;
            if (sky.storm) shared.uStorm.value = Math.max(shared.uStorm.value, sky.storm * .75);
          }
        }
        // Things adrift.
        const live = new Set();
        for (const item of state.flotsam || []) {
          live.add(item.id);
          let thing = adrift.get(item.id);
          if (!thing) { thing = buildFlotsam(item.kind); scene.add(thing); adrift.set(item.id, thing); }
          thing.position.set(item.x, swellAt(item.x, item.y) * 2.4 - 1.2, item.y);
          thing.rotation.set(Math.sin(time * 1.3 + item.phase) * .16, item.angle + time * .05, Math.cos(time * 1.1 + item.phase) * .14);
          if (thing.userData.glint) thing.userData.glint.scale.setScalar(.6 + Math.max(0, Math.sin(time * 2.4 + item.phase)) ** 6 * 2.2);
          if (time > (thing.userData.ringAt || 0)) { thing.userData.ringAt = time + 2.6; ripple(item.x, item.y, 16, 1.6, .5); }
          // Wreckage goes under in its last seconds, and smokes while it floats, so a sinking can be found from afar.
          if (item.wreck) {
            const left = item.life ? clamp((item.left ?? item.life) / item.life, 0, 1) : 1;
            thing.position.y -= (1 - clamp(left / .12, 0, 1)) * 9;
            if (!thing.userData.grew) { thing.userData.grew = true; thing.scale.setScalar(1.35); }
            if (thing.userData.smokes && left > .35 && Math.random() < dt * 2.2) burn(item.x, item.y, 9, false);
          }
        }
        for (const [id, thing] of adrift) if (!live.has(id)) { scene.remove(thing); adrift.delete(id); }
      }
      keepAmbush(world, state, dt);
      // Life in the water.
      seen.clear(); seenSchools.clear(); seenRaiders.clear();
      const near = e => Math.hypot(e.x - anchorX, e.y - anchorZ) < 900 + e.size;
      all.length = 0;
      for (const e of state.creatures) all.push(e);
      for (const e of state.schools) all.push(e);
      for (const mate of state.escort || []) all.push(mate);
      // Recruits (state.allies) are not entities: each gets a stand-in the usual drawing can take.
      for (const a of state.allies || []) {
        let stand = allyStands.get(a.id);
        if (!stand) allyStands.set(a.id, stand = { id: 'ally-' + a.id, ally: true, baseX: a.x, baseY: a.y, phase: 1, shown: 1 });
        const folkKind = ['angler', 'mapmaker', 'ferryman', 'tinker'].includes(a.kind);
        Object.assign(stand, { species: a.species, npc: folkKind ? a.kind : undefined, x: a.x, y: a.y, angle: a.angle, v: a.v || 0, size: a.size || 60, shown: 1, visible: true, hp: a.hp, maxHp: a.maxHp });
        all.push(stand);
      }
      if (allyStands.size > (state.allies || []).length) for (const id of [...allyStands.keys()]) if (!(state.allies || []).some(a => a.id === id)) allyStands.delete(id);
      for (const e of all) {
        if (e.visible === false || e.spent || !near(e)) continue;
        if (e.species === 'fort') continue;
        if (e.ambush) continue;   // (drawn as its own set piece: see `keepAmbush`)
        if (speciesInfo()[e.species]?.hostile || speciesInfo()[e.species]?.vessel) {
          seenRaiders.add(e.id);
          let craft = raiders.get(e.id);
          if (!craft && e.species === 'merchant') {
            // The travelling shop: a hermit crab carrying a shell with a town on it (trader3d.js).
            if (globalThis.HushTrader) {
              const tr = globalThis.HushTrader.build(T, Math.abs(Math.round((e.baseX ?? e.x) * 3 + (e.baseY ?? e.y) * 7)) % 997, { material: (kind, m) => { if (kind !== 'glow') m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = max(outgoingLight * 1.45, diffuseColor.rgb * .62);\n#include <opaque_fragment>'); }; return m; } });
              tr.group.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.type !== 'MeshBasicMaterial') o.castShadow = true; });
              craft = tr.group; craft.userData.trader = tr; craft.userData.at = [e.x, e.y];
            } else craft = buildEatery();
            scene.add(craft); raiders.set(e.id, craft);
          }
          // Wanderers (folk3d.js): the rival angler, the mapmaker, the shrine ferryman, the tinker, the castaway.
          if (!craft && e.npc && globalThis.HushFolk) {
            const kind = e.npc === 'angler' ? 'rival' : e.npc;
            const folk = globalThis.HushFolk.has(kind) ? globalThis.HushFolk.build(T, kind, Math.abs(Math.round((e.baseX ?? e.x) * 3 + (e.baseY ?? e.y) * 7)) % 997, {}) : null;
            if (folk) {
              folk.group.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.type !== 'MeshBasicMaterial') o.castShadow = true; });
              craft = folk.group; craft.userData.folk = folk; craft.userData.at = [e.x, e.y, e.angle || 0]; craft.userData.happy = 0;
              scene.add(craft); raiders.set(e.id, craft);
            }
          }
          if (craft?.userData.folk) {
            const folk = craft.userData.folk, was = craft.userData.at;
            const speed = dt > 0 ? Math.min(300, Math.hypot(e.x - was[0], e.y - was[1]) / dt) : 0;
            let swing = (e.angle || 0) - was[2]; swing = Math.atan2(Math.sin(swing), Math.cos(swing));
            craft.userData.at = [e.x, e.y, e.angle || 0];
            craft.userData.happy = Math.max(0, craft.userData.happy - dt * .5);
            const gap = Math.hypot(e.x - b.x, e.y - b.y), toBoat = Math.atan2(b.y - e.y, b.x - e.x);
            let face = (e.angle || 0) - toBoat; face = Math.atan2(Math.sin(face), Math.cos(face));
            craft.scale.setScalar(Math.max(.9, (e.size || folk.length) / folk.length));
            craft.position.set(e.x, (swellAt(e.x, e.y) - .55) * 3.2, e.y);
            craft.rotation.set(0, -(e.angle || 0), 0);
            folk.update(dt, { time, speed, turn: swing / Math.max(dt, .001), hail: state.hail?.id === e.id ? 1 : clamp(1 - (gap - 150) / 150, 0, .7), faceYaw: face,
              wind: (() => { const w = shared.uWind.value, g = .25 + gustAt(e.x, e.y, time) * 1.1; return [w.x * g, w.y * g]; })(), happy: craft.userData.happy, night: nightNow });
            continue;
          }
          // Pirates sail real ships: a longboat, a war junk, and the black flagship with its lure.
          if (!craft && globalThis.HushShips?.has(e.species)) {
            const ship = globalThis.HushShips.build(T, e.species, Math.abs(Math.round((e.baseX ?? e.x) * 3 + (e.baseY ?? e.y) * 7 + String(e.id).length * 13)) % 997, { crew: e.crewLook || null, material: (m) => { m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = max(outgoingLight * 1.3, diffuseColor.rgb * .55);\n#include <opaque_fragment>'); }; return m; } });
            if (ship) {
              ship.group.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.type !== 'MeshBasicMaterial') o.castShadow = true; });
              craft = ship.group; craft.userData.ship = ship; craft.userData.at = [e.x, e.y, e.angle || 0]; craft.userData.fire = 0;
              scene.add(craft); raiders.set(e.id, craft);
            }
          }
          if (craft?.userData.ship) {
            const ship = craft.userData.ship, was = craft.userData.at, full = e.maxHp || speciesInfo()[e.species]?.hp || e.hp || 1;
            const speed = dt > 0 ? Math.min(300, Math.hypot(e.x - was[0], e.y - was[1]) / dt) : 0;
            let swing = (e.angle || 0) - was[2]; swing = Math.atan2(Math.sin(swing), Math.cos(swing));
            craft.userData.at = [e.x, e.y, e.angle || 0];
            for (const shot of state.shots || []) if (shot.age < .12 && !shot.friendly && Math.hypot(shot.x - e.x, shot.y - e.y) < ship.length * .7 && Math.hypot(shot.x - b.x, shot.y - b.y) > 40) craft.userData.fire = 1;
            craft.userData.fire = Math.max(0, craft.userData.fire - dt * 2.2);
            {
              // Under half its strength a ship is alight: more smoke and more fire the nearer it is to sinking.
              const left = clamp(e.hp / full, 0, 1);
              if (left < .5 && time > (craft.userData.burnAt || 0)) {
                craft.userData.burnAt = time + .10 + left * .5;
                const reach = (e.size || ship.length) * .22, along = (Math.random() - .5) * 1.6;
                burn(e.x + Math.cos(e.angle || 0) * reach * along, e.y + Math.sin(e.angle || 0) * reach * along, Math.max(16, (e.size || ship.length) * .16), left < .34 || Math.random() < .5);
              }
            }
            craft.scale.setScalar(Math.max(.75, (e.size || ship.length) / ship.length) * (e.species === 'raider' ? 1.12 : 1));
            craft.position.set(e.x, (swellAt(e.x, e.y) - .55) * 3.2, e.y);
            craft.rotation.set(0, -(e.angle || 0), 0);
            ship.update(dt, { time, speed, turn: swing / Math.max(dt, .001), hp: clamp(e.hp / full, 0, 1), firing: craft.userData.fire, sinking: 0,
              alert: Boolean(e.alert || e.hunting || Math.hypot(e.x - b.x, e.y - b.y) < 420), wind: (() => { const w = shared.uWind.value, g = .25 + gustAt(e.x, e.y, time) * 1.1; return [w.x * g, w.y * g]; })() });
            continue;
          }
          if (!craft) {
            const grand = e.species === 'flagship', captain = e.species === 'corsair';
            const junk = e.species === 'merchant';
            craft = buildBoat(parts, junk ? { hull: '#8a4a2a', deck: '#d9b070', trim: '#e0a030', crew: false }
              : { hull: grand ? '#25201f' : '#4a4038', deck: '#6b5a48', trim: grand || captain ? '#8f2a22' : '#2c2c30', crew: false }).group;
            const cloth = new T.MeshLambertMaterial({ color: junk ? '#e8c27a' : grand ? '#17191d' : captain ? '#8f2a22' : '#3e454d', side: T.DoubleSide });
            if (junk) for (const x of [-26, -6, 16, 30]) {
              const lamp = new T.Mesh(new T.SphereGeometry(2.2, 8, 6), new T.MeshBasicMaterial({ color: '#ffd27a' }));
              lamp.position.set(x, 15 + (x & 3), x % 2 ? 9 : -9);
              craft.add(lamp);
            }
            const spar = new T.MeshLambertMaterial({ color: '#3a2f27' });
            for (const x of grand ? [-18, 4, 24] : junk ? [-12, 16] : [4]) {
              const tall = grand && x === 4 ? 56 : 46;
              const sailShape = new T.BufferGeometry();
              sailShape.setAttribute('position', new T.Float32BufferAttribute([x, tall, 0, x, 12, 0, x - (grand ? 17 : 28), 13, 5, x, tall, 0, x, 12, 0, x - (grand ? 17 : 28), 13, -5], 3));
              sailShape.computeVertexNormals();
              const sail = new T.Mesh(sailShape, cloth);
              const pole = new T.Mesh(new T.CylinderGeometry(.8, 1, tall, 6), spar);
              pole.position.set(x, tall / 2 + 4, 0);
              sail.castShadow = pole.castShadow = true;
              craft.add(sail, pole);
            }
            if (!junk) {
              const black = new T.MeshLambertMaterial({ color: '#141518', side: T.DoubleSide }), blood = new T.MeshLambertMaterial({ color: '#b32a22', side: T.DoubleSide });
              const bone = new T.MeshLambertMaterial({ color: '#efe8d4' }), iron = new T.MeshLambertMaterial({ color: '#2a2c30' });
              const ember = new T.MeshBasicMaterial({ color: '#ff5a2a' });
              const put = (mesh, x, y, z, rx = 0, ry = 0, rz = 0) => { mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = true; craft.add(mesh); return mesh; };
              // A ragged pennant at every masthead and a stripe of red across every sail.
              for (const x of grand ? [-18, 4, 24] : [4]) {
                const tall = grand && x === 4 ? 56 : 46;
                const pennant = new T.BufferGeometry();
                pennant.setAttribute('position', new T.Float32BufferAttribute([x, tall + 8, 0, x, tall + 1, 0, x - 16, tall + 6, 2, x, tall + 1, 0, x - 9, tall + 2, -1, x - 16, tall + 6, 2], 3));
                pennant.computeVertexNormals();
                put(new T.Mesh(pennant, black), 0, 0, 0);
                const stripe = new T.BufferGeometry(), w = grand ? 17 : 28;
                stripe.setAttribute('position', new T.Float32BufferAttribute([x - .3, tall * .62, .4, x - .3, tall * .44, .4, x - w * .62, 13 + (tall - 13) * .2, 3.6, x - .3, tall * .62, .4, x - w * .62, 13 + (tall - 13) * .2, 3.6, x - w * .42, 13 + (tall - 13) * .48, 2.6], 3));
                stripe.computeVertexNormals();
                put(new T.Mesh(stripe, captain || grand ? bone : blood), 0, 0, 0);
              }
              // Round shields hung along the rail, an iron ram at the stem, a tiller lamp burning red.
              for (let k = 0; k < (grand ? 7 : 4); k++) for (const side of [-1, 1]) {
                const x = -22 + k * (grand ? 8 : 12);
                put(new T.Mesh(new T.CylinderGeometry(3, 3, .8, 10), k % 2 ? blood : iron), x, 9.5, side * 10.4, Math.PI / 2);
                put(new T.Mesh(new T.SphereGeometry(.9, 6, 5), bone), x, 9.5, side * 11);
              }
              put(new T.Mesh(new T.ConeGeometry(2.6, 16, 6), iron), 44, 7, 0, 0, 0, -Math.PI / 2);
              put(new T.Mesh(new T.SphereGeometry(1.8, 8, 6), ember), -36, 17, 0);
              put(new T.Mesh(new T.CylinderGeometry(.5, .5, 9, 5), iron), -36, 12, 0);
              // Gun barrels over the side.
              for (let k = 0; k < (grand ? 3 : 1); k++) for (const side of [-1, 1]) put(new T.Mesh(new T.CylinderGeometry(1.3, 1.6, 9, 8), iron), grand ? -14 + k * 14 : 6, 10.5, side * 9, Math.PI / 2);
              if (grand || captain) {
                // A castle on the stern with lit windows, and a skull on the mainsail.
                const timber = new T.MeshLambertMaterial({ color: grand ? '#2e2624' : '#5a3a30' });
                put(new T.Mesh(new T.BoxGeometry(18, 9, 17), timber), -28, 12, 0);
                put(new T.Mesh(new T.BoxGeometry(20, 1.4, 19), iron), -28, 17, 0);
                for (const z of [-5, 0, 5]) put(new T.Mesh(new T.BoxGeometry(.6, 3, 2.6), ember), -37.2, 12.5, z);
                for (const z of [-8.7, 8.7]) for (const x of [-32, -25]) put(new T.Mesh(new T.BoxGeometry(2.6, 3, .6), ember), x, 12.5, z);
                put(new T.Mesh(new T.SphereGeometry(3.4, 10, 8), bone), 4 - 9, 34, 3.2).scale.set(1, 1.1, .3);
                for (const dx of [-1.3, 1.3]) put(new T.Mesh(new T.SphereGeometry(.9, 6, 5), iron), 4 - 9 + dx, 34.6, 4.2).scale.set(1, 1, .3);
              }
              if (grand) {
                put(new T.Mesh(new T.BoxGeometry(14, 7, 15), new T.MeshLambertMaterial({ color: '#2e2624' })), 24, 11, 0);
                for (const x of [-30, -8, 14, 30]) put(new T.Mesh(new T.SphereGeometry(1.6, 8, 6), ember), x, 20, 0);
              }
            }
            scene.add(craft);
            raiders.set(e.id, craft);
          }
          if (craft.userData.trader) {
            // It does not ride the swell: it wades, sways with each slow step, and throws up white water where a foot comes down.
            const tr = craft.userData.trader, S = clamp((e.size || 210) / 200, .9, 1.25), was = craft.userData.at || [e.x, e.y], ca = Math.cos(e.angle || 0), sa = Math.sin(e.angle || 0);
            const pace = dt > 0 ? Math.min(60, Math.hypot(e.x - was[0], e.y - was[1]) / dt) : 0, near = Math.hypot(e.x - b.x, e.y - b.y), w = shared.uWind.value;
            craft.userData.at = [e.x, e.y];
            craft.scale.setScalar(S);
            craft.rotation.order = 'YXZ';
            craft.position.set(e.x, 0, e.y);
            craft.rotation.set(0, -(e.angle || 0), 0);
            const roll = tr.update(dt, { time, speed: pace, asleep: e.asleep ? 1 : 0, night: nightNow, hail: e.asleep ? 0 : clamp(1 - (near - 260) / 160, 0, 1), faceYaw: (e.angle || 0) - Math.atan2(b.y - e.y, b.x - e.x), wind: [w.x * w.z, w.y * w.z],
              step: (lx, lz) => { const fx = e.x + (ca * lx - sa * lz) * S, fz = e.y + (sa * lx + ca * lz) * S; ripple(fx, fz, 46 * S, 2, .8); spray(fx, fz, 9, 1.1, 18, 0); } });
            craft.rotation.set(roll || 0, -(e.angle || 0), 0);
            continue;
          }
          if (craft.userData.walk) {
            // The tea house walks: it does not ride the swell, it sways with each slow step and leaves rings where its feet come down.
            const S = e.size / 150, was = craft.userData.at || [e.x, e.y], ca = Math.cos(e.angle || 0), sa = Math.sin(e.angle || 0);
            const pace = dt > 0 ? Math.min(60, Math.hypot(e.x - was[0], e.y - was[1]) / dt) : 0;
            craft.userData.at = [e.x, e.y];
            craft.scale.setScalar(S);
            craft.rotation.order = 'YXZ';
            craft.position.set(e.x, 3.4 * S, e.y);
            const roll = craft.userData.walk(dt, time, pace, (lx, lz) => ripple(e.x + (ca * lx - sa * lz) * S, e.y + (sa * lx + ca * lz) * S, 30 * S, 1.8, .7));
            craft.rotation.set(roll, -(e.angle || 0), Math.sin(time * .5 + (e.phase || 0)) * .008);
            continue;
          }
          craft.scale.setScalar(e.size / 77);
          craft.rotation.order = 'YXZ';
          craft.position.set(e.x, (swellAt(e.x, e.y) - .55) * 3.2, e.y);
          const beast = craft.userData.beast;
          craft.rotation.set(Math.sin(time * 1.1 + (e.phase || 0)) * (beast ? .015 : .06), -e.angle, Math.sin(time * .8 + (e.phase || 0)) * (beast ? .012 : .03));
          if (beast) beast.update(dt, { pace: 30, turn: 0, size: 160, time });
          continue;
        }
        const floor = bedAt(e.x, e.y);
        const depth = swimDepth(e, state, floor);
        if (e.species === 'reeffry' || speciesInfo()[e.species]?.shoal) {
          seenSchools.add(e.id);
          const group = schoolFor(e);
          const schoolFade = leap?.r.id===e.id ? 1 : clamp(((e.shown ?? 1) - .03) / .3, 0, 1);
          group.visible = schoolFade > .02;
          group.userData.fish.forEach(model => model.fade(schoolFade));
          if (schoolFade > .7 && time > (group.userData.tellAt || 0) && Math.hypot(e.x - b.x, e.y - b.y) < 520) {
            group.userData.tellAt = time + 1.6 + randomAt(e.phase || 1, 5) * 1.5;
            ripple(e.x + (randomAt(time, 3) - .5) * 30, e.y + (randomAt(time, 7) - .5) * 30, 10, 1.1, .6);
          }
          group.position.set(e.x, -2.5 - depth * .55, e.y);
          // A shoal streams along its heading in loose lanes, and bursts apart when the hull is on top of it.
          const fright = clamp(1 - Math.hypot(b.x - e.x, b.y - e.y) / 95, 0, 1);
          const ca = Math.cos(e.angle || 0), sa = Math.sin(e.angle || 0);
          const schoolPace = dt > 0 ? Math.hypot(e.x - (group.userData.x ?? e.x), e.y - (group.userData.y ?? e.y)) / dt : 0;
          group.userData.x = e.x; group.userData.y = e.y;
          group.userData.fish.forEach((model, i) => {
            const fish = model.group;
            const lane = (randomAt(i, 3) - .5) * 2, back = randomAt(i, 9);
            const weave = Math.sin(time * (1.6 + back) + i * 1.7);
            const along = (back - .5) * 40 * (1 + fright), side = lane * 15 * (1 + fright * 2.4) + weave * 3;
            fish.position.set(ca * along - sa * side, Math.sin(time + i) * 1.5, sa * along + ca * side);
            fish.rotation.y = -((e.angle || 0) + weave * .25 + lane * fright * .9);
            // One fish or another hops clear of the water, and more of them when the hull is among them.
            const hop = ((time * (.11 + fright * .25) + randomAt(i, 5) * 7.3 + (e.phase || 0)) % 1) / .07;
            if (leap?.r.id!==e.id && hop < 1 && schoolFade > .7 && depth < 14) {
              fish.position.y += 4 * hop * (1 - hop) * (9 + depth * .55 + randomAt(i, 17) * 5);
              fish.rotation.z = (1 - 2 * hop) * .9;
              if (!fish.userData.hop) { fish.userData.hop = true; spray(e.x + fish.position.x, e.y + fish.position.z, 2, 13, 3); ripple(e.x + fish.position.x, e.y + fish.position.z, 8, .9, .7); }
            } else { if (fish.userData.hop) { fish.userData.hop = false; ripple(e.x + fish.position.x, e.y + fish.position.z, 10, 1, .7); } fish.rotation.z = 0; }
            const long = clamp((e.size || 16) * .75, 11, 20) * (.8 + randomAt(i, 71) * .5);
            fish.scale.setScalar(long);
            if(leap?.r.id===e.id && i===0){
              const at=group.position;
              poseBody(fish,leap,at.x,at.y,at.z);
              fish.scale.setScalar(long*(1+.35*leap.blend));
              model.update(dt,{pace:leap.airborne?42:135,turn:leap.bank,size:long,time,hooked:true});
              return;
            }
            model.update(dt, { pace: Math.min(160, schoolPace) + 14 + fright * 60 + Math.abs(weave) * 6, turn: Math.cos(time * (1.6 + back) + i * 1.7) * .6, size: long, time });
          });
          continue;
        }
        if (e.worm && globalThis.HushDread) continue;   // the worm's head is drawn by drawDread
        // The great ones are not built like the rest: each has its own body, its own moves and its own lights.
        if (globalThis.HushBosses?.has(e.species)) {
          let titan = titans.get(e.id);
          if (!titan) {
            // A tamed one is a small one of its kind, grown from its own seed and washed in its own colour.
            const wash = e.pet ? new T.Color().setHSL(((e.seed || 1) % 997) / 997, .5, .74) : null;
            const body = globalThis.HushBosses.build(T, e.species, e.pet ? (e.seed || 1) % 9973 : Math.abs(Math.round(e.x * 3 + e.y * 7)) % 9973,
              { material: (m) => { if (wash && m.color && !m.transparent) m.color.multiply(wash); return aquatic(m); } });
            if (body) {
              body.group.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.blending !== T.AdditiveBlending) o.castShadow = true; });
              scene.add(body.group);
              titan = { body, awake: e.asleep || e.village ? 0 : 1, hp: e.hp, hurt: 0, heading: e.angle || 0, lastX: e.x, lastY: e.y };
              titans.set(e.id, titan);
            }
          }
          if (titan) {
            titan.seen = time;
            const data = speciesInfo()[e.species] || {}, full = e.maxHp || data.hp || e.hp || 1, S = (e.size || 300) * (e.pet ? .3 : .56);
            titan.awake += ((e.asleep ? 0 : 1) - titan.awake) * (1 - Math.exp(-dt * .9));
            if (e.hp < titan.hp - 1e-6) titan.hurt = 1;
            titan.hp = e.hp; titan.hurt = Math.max(0, titan.hurt - dt * 3);
            let swing = (e.angle || 0) - titan.heading; swing = Math.atan2(Math.sin(swing), Math.cos(swing));
            titan.heading += swing * (1 - Math.exp(-dt * 4));
            const pace = dt > 0 ? Math.min(400, Math.hypot(e.x - titan.lastX, e.y - titan.lastY) / dt) : 0;
            titan.lastX = e.x; titan.lastY = e.y;
            const g = titan.body.group, ch = Math.cos(titan.heading), sh = Math.sin(titan.heading), frac = e.pet ? 1 : clamp(e.hp / full, 0, 1);
            g.position.set(e.x, e.z || 0, e.y); g.rotation.y = -titan.heading; g.scale.setScalar(S);
            let attack = null;
            if (e.attack) {
              const ax = (e.attack.x ?? b.x) - e.x, ay = (e.attack.y ?? b.y) - e.y;
              attack = { kind: e.attack.kind, t: e.attack.t || 0, warn: e.attack.warn ?? .8, live: e.attack.live ?? .3, dx: (ax * ch + ay * sh) / S, dz: (-ax * sh + ay * ch) / S };
            }
            titan.body.update(dt, { time, awake: titan.awake, hp: frac, phase: (state.boss && state.boss.id === e.id && (state.boss.part === 1 || state.boss.part === 2 || state.boss.part === 3) && state.boss.part) || (frac > .66 ? 1 : frac > .33 ? 2 : 3),
              hurt: titan.hurt, attack, pace, turn: swing / Math.max(dt, .001) });
            if (titan.awake > .2 && titan.awake < .95 && time > (titan.rise || 0)) { titan.rise = time + .35; ripple(e.x + (randomAt(time, 4) - .5) * S, e.y + (randomAt(4, time) - .5) * S, S * .5, 2.2, .9); }
            continue;
          }
        }
        const item = swimmerFor(e);
        if (!item) continue;
        seen.add(e.id);
        // Out of sight means out of sight: a sleeping giant is a faint shape, everything else fades in as it rises.
        const isBoss = Boolean(speciesInfo()[e.species]?.boss), shownNow = String(e.id).startsWith('fleet-') ? 1 : e.shown ?? 1;
        const fade = isBoss ? clamp(.10 + shownNow * 1.5, 0, 1) : clamp((shownNow - .03) / .3, 0, 1);
        item.group.visible = fade > .02;
        item.mesh.castShadow = fade > .6;
        item.model.fade(fade);
        if (fade > .7 && !isBoss && time > (item.tellAt || 0) && Math.hypot(e.x - b.x, e.y - b.y) < 520) {
          item.tellAt = time + 2.2 + randomAt(e.phase || 1, 5) * 2;
          ripple(e.x, e.y, 9 + e.size * .1, 1.3, .55);
        }
        const heading = e.angle || 0, long = e.size;
        const pace = dt > 0 ? Math.min(400, Math.hypot(e.x - (item.lastX ?? e.x), e.y - (item.lastY ?? e.y)) / dt) : 0;
        let swing = heading - (item.lastAngle ?? heading);
        swing = Math.atan2(Math.sin(swing), Math.cos(swing));
        const turnRate = swing / Math.max(dt, .001);
        item.lastX = e.x; item.lastY = e.y; item.lastAngle = heading;
        // Nothing swims through the ground. The body is kept above the bed under its nose, middle and tail, and above any rock
        // or coral in its way: it rises over them, and animals that live on the bottom walk up and over.
        const ch = Math.cos(heading), sh = Math.sin(heading), half = long * .42;
        const bottomLiver = item.plan === 'crab' || item.plan === 'star' || item.plan === 'urchin' || item.plan === 'slug' || item.plan === 'clam';
        const girth = long * (bottomLiver ? .05 : item.plan === 'jelly' ? .34 : item.plan === 'turtle' || item.plan === 'ray' ? .09 : .13) + 1.2;
        let ground = -Math.min(floor, bedAt(e.x + ch * half, e.y + sh * half), bedAt(e.x - ch * half, e.y - sh * half));
        const rock = standingAt(e.x, e.y, half * .8);
        if (rock !== null) ground = Math.max(ground, rock);
        const buried = clamp(e.buried || 0, 0, 1);
        // A crab with a stone in reach does not dig: it backs in under the stone and is gone.
        if (item.plan === 'crab' && buried > 0) { if (item.den === undefined) item.den = rockNear(e.x, e.y, 80); } else item.den = undefined;
        let seatX = e.x, seatZ = e.y;
        if (item.den) {
          const away = Math.hypot(e.x - item.den[0], e.y - item.den[1]) || 1, in01 = buried * buried * (3 - 2 * buried);
          const hx = item.den[0] + (e.x - item.den[0]) / away * item.den[2] * .35, hz = item.den[1] + (e.y - item.den[1]) / away * item.den[2] * .35;
          seatX += (hx - e.x) * in01; seatZ += (hz - e.y) * in01;
        }
        const ceiling = -(item.plan === 'jelly' ? 2 : 1) - long * .04;
        // A giant in water too shallow for it lies low: the body is pressed flatter instead of breaking the surface or the bed.
        const tall = long * (item.plan === 'turtle' ? .2 : item.plan === 'jelly' ? .36 : .13);
        const squash = clamp((ceiling - ground) / (girth + tall), .3, 1);
        let wantY = bottomLiver ? ground + girth : Math.max(-depth, ground + girth * squash);
        // (The cove's own animals lie just under the skin of the swamp, or its murk would swallow them whole.)
        if (item.plan === 'odd') wantY = -(2 + long * .035);
        wantY = Math.min(wantY, ceiling - tall * squash) - (item.den ? 0 : buried * girth * 1.5);
        if (item.den) wantY = -bedAt(seatX, seatZ) + girth;
        item.y = item.y === null ? wantY : item.y + (wantY - item.y) * (1 - Math.exp(-dt * (bottomLiver ? 9 : 3.5)));
        if (!buried && squash === 1) item.y = Math.max(item.y, ground + girth * .8);
        const sink = dt > 0 ? ((item.lastY3 ?? item.y) - item.y) / dt : 0;
        item.lastY3 = item.y;
        const ease = 1 - Math.exp(-6 * Math.max(dt, .001));
        const still = bottomLiver || item.plan === 'jelly' || item.plan === 'nautilus';
        item.bank += ((still ? 0 : clamp(turnRate * .22, -.5, .5)) - item.bank) * ease;
        item.nose += ((still ? 0 : clamp(-sink * .03, -.55, .55)) - item.nose) * ease;
        item.group.position.set(seatX, item.y, seatZ);
        item.group.rotation.order = 'YZX';
        item.group.rotation.set(item.bank, -(heading + (item.plan === 'crab' ? Math.PI / 2 : 0)), item.nose);
        item.group.scale.set(long, long * squash, long);
        // Now and then something that is up throws itself clear of the water: a fish hops, a ray flaps out, a whale heaves
        // itself up and falls on its side.
        if (!item.leap && state.haul?.id !== e.id && state.line?.targetId !== e.id && fade > .85 && !isBoss && !e.engaged && !e.buried && (item.plan === 'fish' || item.plan === 'shark' || item.plan === 'whale' || item.plan === 'ray') && item.y > -22
          && state.line?.targetId !== e.id && Math.hypot(e.x - b.x, e.y - b.y) < 640) {
          if (item.leapAt === undefined) item.leapAt = time + 3 + randomAt(e.phase || 1, 13) * (long > 110 ? 40 : 18);
          else if (time > item.leapAt || globalThis.__leapNow) {
            const big = long > 110;
            item.leap = { t: 0, big, dur: big ? 2.5 : .7 + long * .005, high: big ? long * .30 : 8 + long * .24, from: item.y, side: randomAt(e.phase || 1, time) < .5 ? 1 : -1 };
            item.leapAt = time + (big ? 45 + randomAt(time, 5) * 60 : 10 + randomAt(time, 5) * 26);
            spray(e.x, e.y, big ? 50 : 7, big ? 58 : 24, long * .3, [ch * pace * .3, sh * pace * .3]);
            ripple(e.x, e.y, Math.min(90, 14 + long * .4), 1.6, 1);
          }
        }
        // A pal going for something on or near the boat throws itself out of the water at it.
        if (e.pounce && e.pounce !== item.pounced) {
          if (!item.leap) { item.leap = { t: 0, big: false, dur: .6, high: 36, from: item.y, side: 1 }; spray(e.x, e.y, 12, 30, long * .4); ripple(e.x, e.y, 26, 1.2, 1); }
          item.pounced = e.pounce;
        }
        if(state.line?.targetId===e.id||state.haul?.id===e.id)item.leap=null;
        if (item.leap) {
          const L = item.leap;
          L.t += dt;
          const k = L.t / L.dur;
          if (k >= 1) {
            item.leap = null;
            spray(e.x, e.y, L.big ? 90 : 10, L.big ? 70 : 22, long * (L.big ? .7 : .3));
            ripple(e.x, e.y, Math.min(120, 18 + long * .55), 2.2, 1);
            if (L.big) { ripple(e.x, e.y, Math.min(70, long * .3), 1.4, 1); ripple(e.x, e.y, Math.min(160, long * .8), 3, .7, .3); if (Math.hypot(e.x - b.x, e.y - b.y) < 420) shake = Math.max(shake, .3); }
          } else {
            const arc = 4 * k * (1 - k);
            item.group.position.y = L.from * (1 - arc) + arc * L.high;
            item.group.rotation.z = (1 - 2 * k) * (L.big ? .75 : 1.0);
            if (L.big) item.group.rotation.x = item.bank + Math.sin(k * Math.PI) * 1.25 * L.side;
            item.model.fade(1);
          }
        }
        if (item.crest) {
          // The rags stream as it swims; the harpoons go under with it and are the first thing up.
          item.crest.visible = !e.downed && (e.shown ?? 1) > .2;
          item.crest.userData.rags.forEach((rag, k) => { rag.rotation.y = Math.PI + Math.sin(time * 3.1 + k * 1.9) * .5; rag.rotation.z = Math.sin(time * 4.3 + k) * .18; });
        }
        if(leap?.r.id===e.id){
          poseBody(item.group,leap,0,0,0,item.plan==='crab');
          item.group.visible=true;item.model.fade(1);item.group.scale.setScalar(long);
        }
        item.model.update(dt, { pace:leap?.r.id===e.id?(leap.airborne?32:124):pace, turn: turnRate, size: long, time, buried, hooked: state.line?.targetId === e.id && (state.line.phase === 'bite' || state.line.phase === 'towing') });
        { // Two points that follow the animal with a lag: where it was a moment ago, and before that. The streak runs through them.
          if (item.lagX === undefined || Math.hypot(item.lagX - e.x, item.lagY - e.y) > 500) { item.lagX = item.lag2X = e.x; item.lagY = item.lag2Y = e.y; }
          const k1 = Math.min(1, dt * 7), k2 = Math.min(1, dt * 4.5);
          item.lagX += (e.x - item.lagX) * k1; item.lagY += (e.y - item.lagY) * k1;
          item.lag2X += (item.lagX - item.lag2X) * k2; item.lag2Y += (item.lagY - item.lag2Y) * k2;
          if (pace > 70 && (e.shown ?? 1) > .3 && !buried) bolters.push({ x: e.x, y: e.y, x1: item.lagX, y1: item.lagY, x2: item.lag2X, y2: item.lag2Y, angle: e.angle || 0, pace, long, deep: Math.max(2, item.depth ?? 6), show: clamp(((e.shown ?? 1) - .3) / .4, 0, 1) });
        }
        // Close to the bottom it stirs the sand: a puff when it darts, digs in or lands, a trail when it crawls.
        const off = item.y - ground;
        if (off < girth * 2.4 + 5 && ground > -70 && time > item.puff) {
          const digging = Math.abs(buried - (item.lastBuried ?? buried)) > .001;
          if (digging || pace > 60 || (bottomLiver && pace > 6)) {
            item.puff = time + (digging ? .12 : pace > 60 ? .16 : .5);
            sandPuff(e.x - ch * half * .6 + (randomAt(time * 9, e.size) - .5) * long * .4, ground + 1, e.y - sh * half * .6 + (randomAt(e.size, time * 7) - .5) * long * .4,
              clamp(long * (digging ? .34 : .2), 4, 30), digging ? 1.6 : 1.1);
          }
        }
        item.lastBuried = buried;
        const depthNow = -item.y;
        // It breaks the surface coming up, and leaves a ring where it went down.
        const up = depthNow < 14;
        if (item.wasUp !== undefined && up !== item.wasUp) {
          ripple(e.x, e.y, Math.min(60, 16 + e.size * .3), 1.6, .9);
          if (up) ripple(e.x, e.y, Math.min(34, 8 + e.size * .16), 1.0, .9);
          // Something big coming up heaves water with it; something small going down fast flicks a few drops.
          if (up && e.size > 70) spray(e.x, e.y, Math.min(26, Math.round(e.size * .1)), 12 + e.size * .1, e.size * .25);
          else if (pace > 70) spray(e.x, e.y, 3, 14, 5);
        }
        item.wasUp = up;
        item.depth = depthNow;
        if (depthNow < 16 && time > item.stir) {
          item.stir = time + (e.shiny ? .7 : 2.2 + randomAt(e.phase || 1, e.size) * 1.6);
          ripple(e.x + (e.shiny ? (randomAt(time, 3) - .5) * e.size * .5 : 0), e.y, Math.min(34, 10 + e.size * .2), 1.5, e.shiny ? .95 : .5);
        }
      }
      drawPuffs(dt);
      drawSpray(dt);
      drawPyre(dt);
      drawRadiant(state, dt);
      drawEggs(state, dt, bedAt, aquatic);
      drawFrogs(state, dt);
      drawTags(state);
      if ((softTick = (softTick + 1) % 24) === 0) globalThis.HushStrokes?.soften?.(scene, 5);   // round off the edges of anything new (a few a frame)
      drawDread(state, dt);
      {
        const sky = state.weather, veer = .6 + Math.sin(time * .011) * .7 + Math.sin(time * .0037 + 2) * .5, w = shared.uWind.value;
        const wx = sky?.wind ? sky.wind[0] : Math.cos(veer), wz = sky?.wind ? sky.wind[1] : Math.sin(veer), len = Math.hypot(wx, wz) || 1;
        w.x += (wx / len - w.x) * Math.min(1, dt * .5); w.y += (wz / len - w.y) * Math.min(1, dt * .5);
        { const l = Math.hypot(w.x, w.y) || 1; w.x /= l; w.y /= l; }
        w.z += (clamp(.55 + (sky?.storm || 0) * .6 + shared.uStorm.value * .4, 0, 1.2) - w.z) * Math.min(1, dt * .5);
      }
      for (const [id, item] of swimmers) if (!seen.has(id)) releaseSwimmer(id, item, true);
      for (const [id, group] of schools) if (!seenSchools.has(id)) releaseSchool(id, group);
      for (const [id, craft] of raiders) if (!seenRaiders.has(id)) { scene.remove(craft); craft.userData.ship?.dispose(); raiders.delete(id); }
      for (const [id, titan] of titans) if (titan.seen !== time) { scene.remove(titan.body.group); titan.body.dispose(); titans.delete(id); }

      {
        const [chl, silt, abyss] = watersAt(b.x, b.y);
        hueGoal.set(.10 + chl * .22 + silt * .12, .62 + silt * .12 - abyss * .22, .68 - chl * .46 - silt * .04 + abyss * .2);
        hueNow.lerp(hueGoal, 1 - Math.exp(-.6 * dt));
        paint.uniforms.uHue.value.copy(hueNow);
      }
      cullScenery();
      drawBelow(state, dt);
      renderer.setRenderTarget(easel);
      renderer.render(scene, camera);
      if (look !== 'old') {
        paintUniforms.uTitleHaze.value = titleOn ? 1 : 0;
        paintUniforms.uInvProj.value.copy(camera.projectionMatrixInverse); paintUniforms.uCamWorld.value.copy(camera.matrixWorld);
        paintUniforms.uNearFar.value.set(camera.near, camera.far);
      }
      if (look !== 'old') {
        paintUniforms.uFocus.value = Math.hypot(camera.position.x - b.x, camera.position.y - 4, camera.position.z - b.y);
        // Bloom: what is brightest, a quarter size, spread twice (a tight glow and a wide one).
        const u = bloomMat.uniforms, pass = (from, to, x, y, cut) => { u.tMap.value = from.texture; u.uStep.value.set(x, y); u.uCut.value = cut; renderer.setRenderTarget(to); renderer.render(bloomScene, paintCamera); };
        pass(easel, bloomA, 1 / easel.width, 1 / easel.height, look === 'fine' ? .80 : .92);
        pass(bloomA, bloomB, 1.2 / bloomA.width, 0, 0); pass(bloomB, bloomA, 0, 1.2 / bloomA.height, 0);
        pass(bloomA, bloomB, 2.6 / bloomA.width, 0, 0); pass(bloomB, bloomA, 0, 2.6 / bloomA.height, 0);
        // The whole frame, soft: what the far and the near water are painted from when they fall out of focus.
        if (look === 'fine') { pass(easel, softA, 1 / easel.width, 1 / easel.height, 9); pass(softA, softB, 1.5 / softA.width, 0, 0); pass(softB, softA, 0, 1.5 / softA.height, 0); }
      }
      paintQuad.material = look === 'glade' ? glade : look === 'fine' ? fine : paint;
      renderer.setRenderTarget(null);
      renderer.render(paintScene, paintCamera);
      realmFx?.glow(renderer, camera);

      // Names and notices drawn over the scene.
      overlay.setTransform(1, 0, 0, 1, 0, 0);
      overlay.clearRect(0, 0, canvas.width, canvas.height);
      overlay.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      labels.length = 0;
      labels.push([state.port.x, 20, state.port.y + 30, state.port.name || 'Reedhaven', 'rgba(228,219,178,.92)']);
      if (hover && !state.line) {
        const target = all.find(e => e.visible !== false && !e.spent && (swimmers.get(e.id)?.depth ?? 0) < 30 && Math.hypot(hover.x - e.x, hover.y - e.y) < Math.max(25, e.size * (speciesInfo()[e.species]?.boss ? .47 : .34)));
        if (target) {
          const known = state.known?.[target.species];
          const name = speciesInfo()[target.species]?.hostile ? speciesInfo()[target.species].name : known ? speciesInfo()[target.species]?.name : '?';
          if (name) labels.push([target.x, 30, target.y - Math.min(60, target.size * .2), name, '#eae4c5']);
        }
      }
      drawEggMarks(state);
      drawHulls(state);
      drawPops();
      if (line?.phase === 'bite' && !yardOn) {
        // Keep the hook and pull gestures in the same visual language. At the
        // limit of a long cast, keep the cue inside the screen in that direction.
        projector.set(line.x, 0, line.y).project(camera);
        const x = clamp((projector.x * .5 + .5) * view.width, 62, view.width - 62);
        const y = clamp((.5 - projector.y * .5) * view.height, 92, view.height - 90);
        const left = 1 - (line.elapsed - line.biteAt) / line.biteWindow;
        drawFocus({x, y, radius:23, hot:true, fill:left, dark:0, color:'#ffdf80'});
      }
      drawReelRing(state);
      drawHaulRing(state);
      keepArmShots(state, dt);
      keepBeams(state, world);
      keepLanterns(state, world);
      projector.set(state.port.x, 8, state.port.y).project(camera);
      if (!yardOn && (Math.abs(projector.x) > 1.02 || Math.abs(projector.y) > 1.02 || projector.z > 1)) {
        const hdx = state.port.x - anchorX, hdz = state.port.y - anchorZ, hd = Math.hypot(hdx, hdz) || 1, ux = hdx / hd, uy = hdz / hd;
        const hx = view.width * (.5 + ux * .43), hy = view.height * (.5 + uy * .38);
        overlay.globalAlpha = .32; overlay.fillStyle = '#0c2226';
        overlay.beginPath(); overlay.arc(hx, hy, 14, 0, TAU); overlay.fill();
        overlay.globalAlpha = .7 + Math.sin(time * 1.6) * .15;
        overlay.strokeStyle = '#f1e2b0'; overlay.lineWidth = 1.6; overlay.lineCap = 'round';
        overlay.beginPath();
        overlay.arc(hx, hy - 6, 2.6, 0, TAU);
        overlay.moveTo(hx, hy - 3.4); overlay.lineTo(hx, hy + 7);
        overlay.moveTo(hx - 4, hy); overlay.lineTo(hx + 4, hy);
        overlay.moveTo(hx - 6, hy + 3); overlay.quadraticCurveTo(hx, hy + 10, hx + 6, hy + 3);
        overlay.moveTo(hx + ux * 19 - uy * 5, hy + uy * 19 + ux * 5); overlay.lineTo(hx + ux * 25, hy + uy * 25); overlay.lineTo(hx + ux * 19 + uy * 5, hy + uy * 19 - ux * 5);
        overlay.stroke();
        overlay.globalAlpha = 1;
      }
      overlay.font = '600 11px "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif';
      overlay.textAlign = 'center';
      overlay.textBaseline = 'middle';
      for (const [x, y, z, copy, color] of labels) {
        projector.set(x, y, z).project(camera);
        if (projector.z > 1) continue;
        const sx = (projector.x * .5 + .5) * view.width, sy = (-projector.y * .5 + .5) * view.height;
        const width = overlay.measureText(copy).width + 20;
        overlay.fillStyle = 'rgba(12,36,43,.78)';
        overlay.beginPath();
        overlay.roundRect(sx - width / 2, sy - 10, width, 20, 5);
        overlay.fill();
        overlay.fillStyle = color;
        overlay.fillText(copy, sx, sy);
      }
      if (flashDark > .004) {
        flashDark *= Math.exp(-2.2 * dt);
        overlay.fillStyle = `rgba(11,27,40,${flashDark})`;
        overlay.fillRect(0, 0, view.width, view.height);
      }
    }

    return { ready, resize, draw, point, event, view, touchesIsland, adjustZoom,
      title: on => { titleOn = Boolean(on); },
      yard: on => { yardOn = Boolean(on); },
      // Where points of the boat fall on the screen, as fractions of it, for the yard's rings.
      yardPins: spots => Object.fromEntries(Object.entries(spots).map(([id, [x, y, z]]) => {
        // (A longer, broader hull carries its points out with it; the gun's ring sits on the gun itself.)
        if (id === 'gun') projector.set(launcher.position.x + 3, launcher.position.y + 4, 0);
        else projector.set(x * boatLong, y, z * boatBeam);
        skiff.group.localToWorld(projector).project(camera);
        return [id, [projector.x * .5 + .5, .5 - projector.y * .5]];
      })),
      style: () => {}, portrait,
      hover: position => { hover = position; }, scene };
  }

  globalThis.HushRender = { create };
})();
