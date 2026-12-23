// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can quiet fishing make the sight of a huge creature feel exciting?
// Date: 2026-12-07
(function () {
  "use strict";

  const biomes = {
    shelf: { name: "Sunwash Shelf", color: "#559f99", description: "Open blue-green water" },
    kelp: { name: "Kelpwater", color: "#668f64", description: "Green water rich in unusual life" },
    shoal: { name: "Chalk Shoals", color: "#9bbda2", gear: "draft", description: "A shallow-draft hull clears the hidden rock" },
    current: { name: "Ravel Current", color: "#386e88", gear: "sail", description: "A sail can pull you through the fast water" },
    trench: { name: "Blackglass Trench", color: "#273c5b", gear: "keel", description: "A braced keel is needed in the black water" },
  };

  const materials = {
    scale: { name: "Scales", description: "Light plates for rods and fittings" },
    fiber: { name: "Reef fiber", description: "Tough, flexible strands for advanced gear" },
    pearl: { name: "Tide pearls", description: "Rare pearls found in elusive creatures" },
    plate: { name: "Shell plates", description: "Dense, sea-worn armor" },
  };

  const baits = {
    none: { name: "Bare hook", description: "A plain hook that any small fish might take.", price: 0 },
    worm: { name: "Sea Worm", description: "Draws small fish, leaf-finned rays, and other light swimmers.", price: 2 },
    shrimp: { name: "Reef Shrimp", description: "Draws shellbacks, swift swimmers, and many ribbon eels.", price: 4 },
    glow: { name: "Glow Slug", description: "A faint light for unusual newts and creatures of the deep.", price: 6 },
  };

  const gear = {
    rod: {
      name: "Fishing rods", description: "A better rod improves your odds and holds a heavier catch.",
      levels: [
        { name: "Reed Rod", description: "Bread-and-butter tackle for the shelf.", cost: {} },
        { name: "Spinetip Rod", description: "A stronger line for Mossbacks and Ribbonscales.", cost: { credits: 14, scale: 4 } },
        { name: "Glassline Rod", description: "A weighted line that can hold a Cairnback.", cost: { credits: 22, scale: 6, fiber: 2 } },
      ],
    },
    sail: {
      name: "Sail", description: "Adds speed and lets the boat cross the running current.",
      levels: [{ name: "Windcloth Sail", description: "Cross the Ravel Current and sail faster everywhere.", cost: { credits: 13, scale: 4 } }],
    },
    draft: {
      name: "Shallow hull", description: "Ride high enough to make it over limestone shelves.",
      levels: [{ name: "Shallow Hull", description: "Enter Chalk Shoals and gain a little hull strength.", cost: { credits: 12, scale: 4 } }],
    },
    keel: {
      name: "Keel", description: "Braces the little boat for the darkest water.",
      levels: [{ name: "Braced Keel", description: "Enter Blackglass Trench with a sturdier ship.", cost: { credits: 20, scale: 4, fiber: 2 } }],
    },
    harpoon: {
      name: "Harpoon", description: "A deck launcher for the creatures that attack the boat.",
      levels: [{ name: "Harpoon Rig", description: "Click a nearby Drowncoil to strike. Requires a Braced Keel.", cost: { credits: 24, scale: 4, fiber: 2 } }],
    },
    sounder: {
      name: "Field lens", description: "Identify nearby creatures and fill out the field journal.",
      levels: [{ name: "Field Lens", description: "Records silhouettes, favorite bait, and habitat.", cost: { credits: 8, scale: 2 } }],
    },
  };

  const legacySpecies = {
    reeffry: {
      name: "Reef Fry", rarity: "Common",
      description: "A thread of copper turns into a shoal as it catches the light.",
      habitat: "Shelf and kelp beds", water: ["shelf", "kelp", "shoal"], bait: "worm",
      material: "scale", amount: 2, value: 9, salvage: 5, companion: null,
      requiredRod: 1, size: 16, chance: 0.46, depth: 0.22,
    },
    lilyray: {
      name: "Lilyray", rarity: "Common",
      description: "Each leaf-like fin feels for the faint stirrings of small fish beneath it.",
      habitat: "Shelf and shallow beds", water: ["shelf", "kelp", "shoal"], bait: "worm",
      material: "fiber", amount: 2, value: 14, salvage: 7,
      companion: "Collects Reef Fry as you sail or drift.",
      requiredRod: 1, size: 53, chance: 0.35, passive: 21, towSpeed: 0.06, depth: 0.45,
    },
    lanternnewt: {
      name: "Lantern Newt", rarity: "Uncommon",
      description: "Its warm, translucent lamps fade when it rests and flare when it turns.",
      habitat: "Shelf and kelp pools", water: ["shelf", "kelp", "shoal"], bait: "glow",
      material: "fiber", amount: 3, value: 16, salvage: 8,
      companion: "Finds Reef Fry slowly and gives a small towing boost.",
      requiredRod: 1, size: 57, chance: 0.29, passive: 31, towSpeed: 0.12, depth: 0.55,
    },
    mossback: {
      name: "Mossback", rarity: "Uncommon",
      description: "Soft, green growth hides the old shell of this remarkably strong swimmer.",
      habitat: "Kelp beds and limestone shoals", water: ["kelp", "shoal", "current"], bait: "shrimp",
      material: "plate", amount: 3, value: 21, salvage: 10,
      companion: "Tows the boat with a strong, steady pull.",
      requiredRod: 2, size: 110, chance: 0.28, tug: 2.6, towSpeed: 0.24, depth: 0.64,
    },
    ribbonscale: {
      name: "Ribbonscale", rarity: "Rare",
      description: "Its transparent frills unroll like feathers. It vanishes when startled.",
      habitat: "Open shelf and seams of current", water: ["shelf", "kelp", "current", "trench"], bait: "shrimp",
      material: "pearl", amount: 2, value: 30, salvage: 16,
      companion: "Tows the boat swiftly through open water.",
      requiredRod: 2, size: 150, chance: 0.14, tug: 3.7, rare: true, towSpeed: 0.32, depth: 0.62,
    },
    cairnback: {
      name: "Cairnback", rarity: "Colossal",
      description: "An age of tides has polished the plates on its back smooth as river stone.",
      habitat: "Open water near the shelf edge", water: ["shelf", "kelp", "current", "trench"], bait: "glow",
      material: "plate", amount: 6, value: 58, salvage: 32,
      companion: "Carries the boat gently and harvests a small catch on the way.",
      requiredRod: 3, size: 690, chance: 0.12, tug: 5.3, rare: true, towSpeed: 0.39, passive: 24, depth: 0.68,
    },
    drowncoil: {
      name: "Drowncoil", rarity: "Apex",
      description: "Its pale frills show above the water a moment before the hull takes a blow.",
      habitat: "Blackglass Trench", water: ["trench"], bait: "none",
      material: "plate", amount: 6, value: 90, salvage: 48,
      companion: null, requiredRod: 4, size: 560, chance: 0, boss: true, depth: 0.81,
    },
    raider: {
      name: "Wreckrunner", rarity: "Hostile",
      description: "A scavenger in fast water. Give its bow a wide berth.",
      habitat: "Ravel Current", water: ["current"], bait: "none",
      material: null, amount: 0, value: 0, salvage: 0,
      companion: null, requiredRod: 4, size: 69, chance: 0, hostile: true, depth: 0,
    },
  };

  const fauna = globalThis.HushCreatureCatalog || {};
  const species = { ...legacySpecies, ...fauna };

  // Keep legacy slots stable so older saves can still resolve lines and spent encounters.
  const originalPools = Object.fromEntries(Object.keys(biomes).map((biome) => [biome,
    Object.keys(legacySpecies).filter((id) => {
      const data = legacySpecies[id];
      return data.water.includes(biome) && !data.rare && !data.boss && !data.hostile;
    }),
  ]));
  const faunaPools = Object.fromEntries(Object.keys(biomes).map((biome) => {
    const ids = Object.keys(fauna).filter((id) => fauna[id].biome === biome);
    return [biome, { common: ids.filter((id) => !fauna[id].rare), rare: ids.filter((id) => fauna[id].rare) }];
  }));

  const swimProfiles = {
    fish: { pace: 0.52, span: 0.98, turn: 0.29 },
    newt: { pace: 0.33, span: 0.71, turn: 0.18 },
    ray: { pace: 0.27, span: 1.0, turn: 0.15 },
    jelly: { pace: 0.22, span: 0.63, turn: 0.09 },
    shell: { pace: 0.21, span: 0.51, turn: 0.13 },
    coil: { pace: 0.39, span: 1.07, turn: 0.27 },
    leviathan: { pace: 0.16, span: 0.90, turn: 0.08 },
  };

  const CHUNK = 610;
  const PORT = { x: -285, y: 105, name: "Mosslight Mooring", radius: 172 };
  const ISLANDS = [
    { id: "moss-cliff", x: -530, y: -80, size: 310, radius: 105, angle: -0.15, variant: 0 },
    { id: "moor-rock", x: -377, y: 88, size: 126, radius: 35, angle: 0.18, variant: 1 },
    { id: "south-ledge", x: -740, y: 253, size: 322, radius: 111, angle: 0.11, variant: 0 },
    { id: "outer-cairn", x: -472, y: -310, size: 105, radius: 27, angle: 0.7, variant: 1 },
  ];

  const TAU = Math.PI * 2;
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function hash(x, y, salt) {
    let bits = Math.imul(x ^ salt, 1597334677) ^ Math.imul(y + salt, 3812015801);
    bits = Math.imul(bits ^ (bits >>> 16), 2246822519);
    bits = Math.imul(bits ^ (bits >>> 13), 3266489917);
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
  }

  function noise(x, y, seed) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    let u = x - left;
    let v = y - top;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const a = hash(left, top, seed) * (1 - u) + hash(left + 1, top, seed) * u;
    const b = hash(left, top + 1, seed) * (1 - u) + hash(left + 1, top + 1, seed) * u;
    return a * (1 - v) + b * v;
  }

  function makeSeed(raw) {
    if (Number.isFinite(raw)) return raw >>> 0;
    if (typeof raw !== "string" || raw.length === 0) return (Math.random() * 4294967296) >>> 0;
    let result = 2166136261;
    for (const character of raw) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
    return result >>> 0;
  }

  function counts(catalog, defaults, saved) {
    return Object.fromEntries(Object.keys(catalog).map((id) => {
      const amount = saved?.[id];
      return [id, Number.isFinite(amount) ? Math.max(0, amount | 0) : (defaults[id] ?? 0)];
    }));
  }

  function records(catalog, data) {
    return Object.fromEntries(Object.keys(catalog).map((id) => [id, !!data?.[id]]));
  }

  function coordinate(value, fallback = 0) {
    return Number.isFinite(value) ? clamp(value, -10000000, 10000000) : fallback;
  }

  function create({ seed, save, emit = () => {}, touchesIsland = (island, x, y) => Math.hypot(x - island.x, y - island.y) < island.radius + 12 } = {}) {
    if (save?.version !== 1) save = null;
    seed = makeSeed(save?.seed ?? seed);
    let rng = Number.isInteger(save?.rng) ? save.rng >>> 0 : seed;
    const random = () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng / 4294967296;
    };
    const ranks = counts(gear, { rod: 1 }, save?.gear);
    for (const id of Object.keys(gear)) ranks[id] = clamp(ranks[id], id === "rod" ? 1 : 0, gear[id].levels.length);
    const maxHull = 100 + ranks.keel * 34 + ranks.draft * 12;
    const marks = new Set(Array.isArray(save?.marks) ? save.marks.filter((id) => typeof id === "string") : []);
    const tamed = records(species, save?.tamed);
    const state = {
      seed, time: Math.max(0, coordinate(save?.time)),
      boat: {
        x: coordinate(save?.boat?.x), y: coordinate(save?.boat?.y),
        angle: coordinate(save?.boat?.angle, -0.63), vx: 0, vy: 0,
        hull: clamp(coordinate(save?.boat?.hull, maxHull), 1, maxHull), maxHull,
      },
      port: { ...PORT },
      gear: ranks, equippedRod: clamp(coordinate(save?.equippedRod, ranks.rod), 1, ranks.rod) | 0,
      inventory: counts(species, {}, save?.inventory), materials: counts(materials, {}, save?.materials),
      bait: counts(baits, { worm: 7, shrimp: 3, glow: 2 }, save?.bait),
      equippedBait: Object.hasOwn(baits, save?.equippedBait) ? save.equippedBait : "worm",
      credits: Math.max(0, coordinate(save?.credits, 18)) | 0,
      seen: records(species, save?.seen), known: records(species, save?.known), tamed,
      companion: tamed[save?.companion] ? save.companion : null, tow: null,
      schools: [], creatures: [], islands: [], biome: "shelf", blocked: null, drift: { x: 0, y: 0 }, nearPort: false,
      line: null, boss: null, wrecked: 0, catches: Math.max(0, coordinate(save?.catches)),
      passiveIn: Math.max(0, coordinate(save?.passiveIn)),
    };

    const chunks = new Map();
    const entities = new Map();
    const rareClock = new Map(Array.isArray(save?.rareClock) ? save.rareClock.filter((entry) => Array.isArray(entry)) : []);
    let currentChunk = "";
    let lastGate = "";
    let gateNoticeAt = -10;
    const openWater = { x: 0, y: 0 };
    let harpoonAt = -10;
    let savedBoss = save?.boss;

    const rotation = hash(11, -9, seed) * TAU;
    const outlets = ["kelp", "shoal", "current", "trench"].map((id, index) => {
      const angle = rotation + 1.5 * index + (hash(4, index, seed) - 0.5) * 0.6;
      const radius = (id === "trench" ? 1190 : 925) + hash(index, 12, seed) * 245;
      const width = id === "trench" ? 498 : 355 + hash(index, 43, seed) * 96;
      return { id, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, width };
    });
    const trench = outlets.find((outlet) => outlet.id === "trench");
    // The nearest deep water to the mooring: the first giant lives there, not in the home shallows.
    const flow = outlets.find((outlet) => outlet.id === "current");
    const deepHome = { x: flow.x * 0.9, y: flow.y * 0.9 };
    const fixedSchools = [
      entity("first-reef", "reeffry", 134, 51, 0.2, seed),
      entity("shelf-lily", "lilyray", 230, 128, 0.94, seed),
      entity("shelf-lantern", "lanternnewt", 191, -126, -2.48, seed),
      entity("dock-reef", "reeffry", -118, -135, 1.8, seed),
      entity("dock-mossback", "mossback", -164, 225, -0.54, seed),
      entity("mooring-reef", "reeffry", -174, 118, 0.45, seed),
    ];
    if (fauna.sunbutton && fauna.pearltoad) {
      fixedSchools.push(
        entity("sunwash-sunbutton", "sunbutton", 66, 190, 0.14, seed),
        entity("sunwash-pearltoad", "pearltoad", -224, -167, -0.6, seed),
      );
    }
    const fixedCreatures = [
      entity("first-cairnback", "cairnback", deepHome.x, deepHome.y, 0.65, seed),
      { ...entity("shelf-ribbonscale", "ribbonscale", 200, 194, -0.72, seed), starts: 17.5 },
      entity("trench-drowncoil", "drowncoil", trench.x * 0.91, trench.y * 0.91, 2.5, seed),
    ];

    refreshNeighborhood();
    if (save?.line && entities.get(save.line.targetId)?.species === save.line.species &&
        ["waiting", "bite", "towing"].includes(save.line.phase) && Number.isFinite(save.line.elapsed)) {
      state.line = { ...save.line };
    }
    state.biome = biomeAt(state.boat.x, state.boat.y);
    state.nearPort = atPort();
    state.seen.cairnback = true;

    function signal(type, message = "", extra = {}) {
      emit({ type, message, ...extra });
    }

    function biomeAt(x, y) {
      const r2 = x * x + y * y;
      if (r2 < 350 * 350) return "shelf";
      const detail = noise(x / 310, y / 310, seed ^ 6703);
      let outletBiome = "shelf";
      let strongest = 0;
      if (r2 < 1870 * 1870) {
        for (const outlet of outlets) {
          const depth = outlet.width + 128 * (detail - 0.5) - Math.hypot(x - outlet.x, y - outlet.y);
          if (depth > strongest) {
            strongest = depth;
            outletBiome = outlet.id;
          }
        }
      }
      if (outletBiome !== "shelf") return outletBiome;
      const depth = noise(x / 1020, y / 1020, seed ^ 56123) * 0.75 + detail * 0.25;
      if (r2 < 640 * 640) return depth > 0.53 ? "kelp" : "shelf";
      if (depth < 0.28) return "trench";
      if (depth < 0.40) return "current";
      if (depth > 0.72) return "shoal";
      return depth > 0.53 ? "kelp" : "shelf";
    }

    function atPort() {
      return distance(state.boat, state.port) <= state.port.radius;
    }

    function getRepairCost() {
      return Math.ceil((state.boat.maxHull - state.boat.hull) / 12);
    }

    function entity(id, kind, x, y, angle, salt) {
      const phase = hash(Math.round(x), Math.round(y), salt ^ 6293) * TAU;
      const data = species[kind];
      const variation = Math.sin(phase) * 0.032;
      const depth = data.hostile ? 0 : clamp(data.depth + variation, 0, 1);
      return { id, species: kind, x, y, angle, size: data.size, depth, baseX: x, baseY: y, heading: angle, phase };
    }

    function generateChunk(cx, cy) {
      const cells = { schools: [], creatures: [], islands: [] };
      const room = (index, salt) => hash(cx * 93 + index * 113, cy * 77 + index * 357, seed ^ salt);
      for (let i = 0; i < 5; i++) {
        const x = (cx + 0.10 + room(i, 2168) * 0.80) * CHUNK;
        const y = (cy + 0.10 + room(i, 5302) * 0.80) * CHUNK;
        if (x * x + y * y < 690 * 690) continue;
        const biome = biomeAt(x, y);
        const draw = room(i, 4099);
        const heading = room(i, 864) * TAU;
        const id = cx + "/" + cy + "/" + i;
        if (i === 4 && draw > 0.28 && ["shelf", "kelp", "shoal"].includes(biome)) {
          const size = 62 + room(i, 642) * 180;
          cells.islands.push({ id, x, y, size, angle: heading, radius: size * 0.33, variant: draw < 0.56 ? 0 : 1 });
        } else if (i === 3 && draw > 0.44 && biome === "current") {
          cells.creatures.push(entity(id, "raider", x, y, heading, seed));
        } else if (i === 3 && draw > 0.88 && biome === "trench" && Math.hypot(x, y) > 1900) {
          cells.creatures.push(entity(id, "drowncoil", x, y, heading, seed));
        } else if (i === 2 && draw > 0.75) {
          const deepWater = biome === "current" || biome === "trench";
          if (deepWater || biome === "kelp") {
            const kind = draw > 0.91 && deepWater ? "cairnback" : "ribbonscale";
            cells.creatures.push(entity(id, kind, x, y, heading, seed));
          }
        } else if (i < 4) {
          const pool = originalPools[biome];
          if (pool.length > 0) cells.schools.push(entity(id, pool[Math.floor(draw * pool.length)], x, y, heading, seed));
        }
      }
      addFauna(cells, cx, cy, room);
      return cells;
    }

    function addFauna(cells, cx, cy, room) {
      const slots = room(7, 4569) < 0.54 ? 2 : 1;
      for (let slot = 0; slot < slots; slot++) {
        for (let attempt = 0; attempt < 5; attempt++) {
          const index = 8 + slot * 5 + attempt;
          const x = (cx + 0.16 + room(index, 7529) * 0.68) * CHUNK;
          const y = (cy + 0.16 + room(index, 8609) * 0.68) * CHUNK;
          if (x * x + y * y < 550 * 550) continue;
          const pool = faunaPools[biomeAt(x, y)];
          if (!pool.common.length) continue;
          const clear = !cells.islands.some((island) => distance(island, { x, y }) < island.size * 0.48 + 38) &&
            !cells.schools.some((fish) => distance(fish, { x, y }) < 74) &&
            !cells.creatures.some((fish) => distance(fish, { x, y }) < 114);
          if (!clear) continue;
          const kinds = pool.rare.length && room(index, 1723) < 0.34 ? pool.rare : pool.common;
          const kind = kinds[Math.floor(room(index, 5371) * kinds.length)];
          const openDeep = ["current", "trench"].includes(biomeAt(x, y));
          if (species[kind].size > 150 && !openDeep) continue;
          const id = cx + "/" + cy + "/fauna-" + slot;
          const item = entity(id, kind, x, y, room(index, 1447) * TAU, seed);
          (species[kind].rare ? cells.creatures : cells.schools).push(item);
          break;
        }
      }
    }

    function refreshNeighborhood() {
      const cx = Math.floor(state.boat.x / CHUNK);
      const cy = Math.floor(state.boat.y / CHUNK);
      const center = cx + "," + cy;
      if (currentChunk === center) return;
      currentChunk = center;
      state.schools = [...fixedSchools];
      state.creatures = [...fixedCreatures];
      state.islands = [...ISLANDS];
      for (let y = cy - 2; y <= cy + 2; y++) {
        for (let x = cx - 2; x <= cx + 2; x++) {
          const key = x + "," + y;
          if (!chunks.has(key)) chunks.set(key, generateChunk(x, y));
          const cells = chunks.get(key);
          state.schools.push(...cells.schools);
          state.creatures.push(...cells.creatures);
          state.islands.push(...cells.islands);
        }
      }
      if (chunks.size > 190) {
        for (const key of chunks.keys()) {
          const [x, y] = key.split(",").map(Number);
          if (Math.abs(x - cx) > 6 || Math.abs(y - cy) > 6) chunks.delete(key);
        }
      }
      entities.clear();
      for (const item of [...state.schools, ...state.creatures]) {
        item.visible = visible(item);
        item.spent = marks.has(item.id);
        entities.set(item.id, item);
      }
    }

    function moveEntity(item, dt) {
      const data = species[item.species];
      const swim = swimProfiles[data.motion];
      const pace = swim?.pace ?? (data.boss ? 0.25 : data.size > 200 ? 0.19 : 0.34);
      const angle = state.time * pace + item.phase;
      const span = data.boss ? 43 : Math.min(38, data.size * 0.48) * (swim?.span ?? 1);
      const chase = (data.boss || data.hostile) && distance(item, state.boat) < (data.boss ? 422 : 244);
      if (chase) {
        const dx = state.boat.x - item.x;
        const dy = state.boat.y - item.y;
        const range = Math.hypot(dx, dy);
        const keep = data.boss ? 159 : 66;
        if (range > keep) {
          const speed = data.boss && state.boss?.phase === "lunge" ? 192 : data.boss ? 51 : 92;
          item.x += dx / range * speed * dt;
          item.y += dy / range * speed * dt;
        }
        turn(item, Math.atan2(dy, dx), dt, 1.85);
        return;
      }
      const x = item.baseX + (Math.sin(angle) - Math.sin(item.phase)) * span;
      const y = item.baseY + (Math.cos(angle * 0.85) - Math.cos(item.phase * 0.85)) * span * 0.74;
      if (data.boss || data.hostile) {
        item.x += (x - item.x) * (1 - Math.exp(-dt * 0.75));
        item.y += (y - item.y) * (1 - Math.exp(-dt * 0.75));
      } else {
        item.x = x;
        item.y = y;
      }
      item.angle = item.heading + Math.sin(angle) * (swim?.turn ?? (data.size > 200 ? 0.088 : 0.21));
    }

    function visible(item) {
      return !!item && !marks.has(item.id) && state.time >= (item.starts ?? 0);
    }

    function maintainEncounters(dt) {
      for (const item of entities.values()) {
        item.visible = visible(item);
        item.spent = marks.has(item.id);
        if (!item.visible) continue;
        moveEntity(item, dt);
        const range = distance(item, state.boat);
        const data = species[item.species];
        if (data.rare && item.species !== "cairnback") {
          if (range < 285 && !rareClock.has(item.id)) rareClock.set(item.id, state.time + 38);
          if (state.time >= (rareClock.get(item.id) ?? Infinity) && state.line?.targetId !== item.id) {
            mark(item);
            if (range < 425) signal("escape", "The rare shape slipped below", { x: item.x, y: item.y, species: item.species });
            continue;
          }
        }
        if (range > 425) continue;
        const firstSight = !state.seen[item.species];
        state.seen[item.species] = true;
        if (state.gear.sounder && !state.known[item.species]) identify(item.species, item);
        if (data.rare && firstSight && item.species !== "cairnback" && !state.gear.sounder) {
          signal("discovery", "Rare movement under the surface", { x: item.x, y: item.y, species: item.species });
        }
        if (data.hostile && !atPort() && range < 132 && state.time > (item.attackAt ?? 0)) {
          item.attackAt = state.time + 3.2;
          damage(13, item, "A Wreckrunner clipped the hull");
        }
      }
      maintainBoss();
    }

    function mark(item) {
      if (!item) return;
      marks.add(item.id);
      rareClock.delete(item.id);
      item.visible = false;
      item.spent = true;
    }

    function turn(body, angle, dt, speed) {
      let delta = (angle - (body.angle % TAU) + Math.PI * 3) % TAU - Math.PI;
      if (delta < -Math.PI) delta += TAU;
      body.angle += delta * (1 - Math.exp(-dt * speed));
    }

    function maintainBoss() {
      const boat = state.boat;
      const activeItem = entities.get(state.boss?.id);
      if (!visible(activeItem) || distance(activeItem, boat) > 575) state.boss = null;
      if (!state.boss && state.wrecked <= 0) {
        const item = state.creatures.find((entry) => species[entry.species].boss && visible(entry) && distance(entry, boat) < 411);
        if (item) {
          const maxHealth = 5;
          state.boss = {
            id: item.id, health: clamp(savedBoss?.id === item.id ? (savedBoss.health ?? maxHealth) : maxHealth, 1, maxHealth),
            maxHealth, active: true, phase: "circling", attackAt: state.time + 2.6,
          };
          savedBoss = null;
          signal("boss", state.gear.harpoon ? "A Drowncoil is circling" : "A Drowncoil is circling. Give it room.", {
            x: item.x, y: item.y, species: item.species,
          });
        }
      }
      const boss = state.boss;
      if (!boss || state.wrecked > 0) return;
      const item = entities.get(boss.id);
      const range = distance(boat, item);
      boss.phase = state.time > boss.attackAt - 0.82 && range < 350 ? "lunge" : "circling";
      if (state.time < boss.attackAt) return;
      boss.attackAt = state.time + 2.75;
      if (range < 270) damage(state.gear.keel ? 30 : 48, item, "The Drowncoil struck the hull");
    }

    function damage(amount, source, message) {
      if (state.wrecked > 0) return;
      state.boat.hull = Math.max(0, state.boat.hull - amount);
      signal("damage", message, { x: state.boat.x, y: state.boat.y, amount, species: source?.species });
      if (state.boat.hull > 0) return;
      if (state.line) endLine("The encounter was lost", "wrecked");
      const boat = state.boat;
      boat.x = state.port.x + 207;
      boat.y = state.port.y + 42;
      boat.vx = 0;
      boat.vy = 0;
      boat.angle = -2.95;
      boat.hull = Math.round(boat.maxHull * 0.48);
      state.boss = null;
      state.wrecked = 2.0;
      state.blocked = null;
      state.biome = biomeAt(boat.x, boat.y);
      signal("wreck", "You drifted back beside the mooring. The boat can still paddle.", { x: boat.x, y: boat.y });
    }

    function updateSailing(dt, axes) {
      const boat = state.boat;
      const dx = clamp(Number(axes.x) || 0, -1, 1);
      const dy = clamp(Number(axes.y) || 0, -1, 1);
      const magnitude = Math.min(1, Math.hypot(dx, dy));
      let speed = (146 + state.gear.sail * 65) * (1 + (species[state.companion]?.towSpeed ?? 0));
      if (boat.hull < boat.maxHull * 0.49) speed *= 0.78;
      if (state.line) speed *= state.line.phase === "towing" ? 0.17 : 0.43;
      const blend = 1 - Math.exp(-dt * (magnitude ? 4.5 : 3.6));
      const norm = Math.max(1, Math.hypot(dx, dy));
      boat.vx += (speed * dx / norm - boat.vx) * blend;
      boat.vy += (speed * dy / norm - boat.vy) * blend;
      if (magnitude) turn(boat, Math.atan2(dy, dx), dt, 6.2);
      const line = state.line;
      const target = entities.get(line?.targetId);
      if (line?.phase === "towing" && visible(target)) {
        const range = distance(boat, target);
        const force = Math.min(range * 0.23, target.size > 260 ? 120 : 62);
        if (range > 18) {
          boat.vx += (target.x - boat.x) / range * force * blend;
          boat.vy += (target.y - boat.y) / range * force * blend;
          turn(boat, Math.atan2(target.y - boat.y, target.x - boat.x), dt, 3);
        }
      }
      const pushing = state.biome === "current" && state.gear.sail;
      // There are no walls. Water the hull is not fitted for runs against the boat like an escalator going the other way:
      // the further in it sails, the harder the current carries it back toward the last easy water.
      const here = biomeAt(boat.x, boat.y);
      const need = biomes[here].gear;
      if (!need || state.gear[need]) {
        openWater.x = boat.x;
        openWater.y = boat.y;
      }
      const inX = boat.x - openWater.x;
      const inY = boat.y - openWater.y;
      const inward = Math.hypot(inX, inY);
      const pushBack = need && !state.gear[need] && inward > 1 ? Math.min(speed * 1.12, inward * 0.62) : 0;
      const ease = 1 - Math.exp(-dt * 1.6);
      state.drift.x += ((inward > 1 ? -inX / inward * pushBack : 0) - state.drift.x) * ease;
      state.drift.y += ((inward > 1 ? -inY / inward * pushBack : 0) - state.drift.y) * ease;
      const against = Math.hypot(state.drift.x, state.drift.y);
      state.blocked = against > speed * 0.45 ? here : null;
      if (state.blocked && magnitude && (lastGate !== here || state.time - gateNoticeAt > 9)) {
        gateNoticeAt = state.time;
        lastGate = here;
        signal("notice", "The current is carrying you back. " + biomes[here].description, { biome: here, x: boat.x, y: boat.y });
      }
      const stepX = (boat.vx + state.drift.x + (pushing ? 26 : 0)) * dt;
      const stepY = (boat.vy + state.drift.y + (pushing ? -16 : 0)) * dt;
      let newX = boat.x + stepX;
      let newY = boat.y + stepY;
      // Rock is the only solid thing, and the hull slides along it instead of stopping dead.
      if (state.islands.some((island) => touchesIsland(island, newX, newY))) {
        if (!state.islands.some((island) => touchesIsland(island, newX, boat.y))) { newY = boat.y; boat.vy *= 0.5; }
        else if (!state.islands.some((island) => touchesIsland(island, boat.x, newY))) { newX = boat.x; boat.vx *= 0.5; }
        else {
          const rock = state.islands.find((island) => touchesIsland(island, newX, newY));
          const away = Math.max(1, distance(rock, boat));
          newX = boat.x + (boat.x - rock.x) / away * 30 * dt;
          newY = boat.y + (boat.y - rock.y) / away * 30 * dt;
          boat.vx *= 0.6;
          boat.vy *= 0.6;
        }
      }
      boat.x = newX;
      boat.y = newY;
      state.biome = biomeAt(newX, newY);
    }

    function update(dt, axes = {}) {
      dt = clamp(Number(dt) || 0, 0, 0.12);
      if (!dt) return;
      state.time += dt;
      state.wrecked = Math.max(0, state.wrecked - dt);
      if (!state.wrecked) updateSailing(dt, axes);
      refreshNeighborhood();
      maintainEncounters(dt);
      maintainLine(dt);
      const docked = atPort();
      if (docked && !state.nearPort) signal("dock", "Mosslight Mooring", { x: state.port.x, y: state.port.y });
      state.nearPort = docked;
      maintainCompanion(dt);
    }

    function maintainCompanion(dt) {
      const data = species[state.companion];
      if (!data) {
        state.tow = null;
        return;
      }
      const boat = state.boat;
      const lateral = 21 + Math.sin(state.time * 1.5) * 8;
      const forward = state.companion === "cairnback" ? 172 : Math.max(65, data.size * 0.32 + 26);
      const x = boat.x + Math.cos(boat.angle) * forward - Math.sin(boat.angle) * lateral;
      const y = boat.y + Math.sin(boat.angle) * forward + Math.cos(boat.angle) * lateral;
      if (state.tow?.species !== state.companion) {
        state.tow = {
          id: "tamed", species: state.companion, size: data.size * 0.78,
          x, y, angle: boat.angle, depth: Math.max(0.26, data.depth * 0.68), visible: true,
        };
      }
      const tow = state.tow;
      const follow = 1 - Math.exp(-dt * 2.7);
      tow.x += (x - tow.x) * follow;
      tow.y += (y - tow.y) * follow;
      turn(tow, boat.angle, dt, 3);
      if (!data.passive) return;
      state.passiveIn += dt;
      if (state.passiveIn < data.passive) return;
      state.passiveIn = 0;
      state.inventory.reeffry += 1;
      state.credits += 2;
      signal("passive", data.name + " gathered a Reef Fry · +2 crowns", { x: tow.x, y: tow.y, species: "reeffry", amount: 2 });
    }

    function eligibleWater(item) {
      const gate = biomes[biomeAt(item.x, item.y)].gear;
      return !gate || state.gear[gate];
    }

    function chooseTarget(x, y) {
      const point = { x, y };
      const boat = state.boat;
      let best = null;
      let direct = null;
      let directDistance = Infinity;
      let score = Infinity;
      for (const item of entities.values()) {
        if (!visible(item) || species[item.species].hostile) continue;
        if (distance(boat, item) > (species[item.species].boss ? 430 : 298 + state.equippedRod * 27)) continue;
        const fromClick = distance(point, item);
        const selected = fromClick - Math.min(125, item.size * 0.20);
        if (fromClick > Math.max(124, item.size * (species[item.species].boss ? 0.47 : 0.34))) continue;
        if (state.time < (item.restUntil ?? 0)) continue;
        if (fromClick < 34 && fromClick < directDistance) {
          direct = item;
          directDistance = fromClick;
        }
        if (selected < score) {
          best = item;
          score = selected;
        }
      }
      if (direct) return direct;
      if (!best) return null;
      if (score > 42) {
        for (const item of state.schools) {
          if (!visible(item) || species[item.species].bait !== state.equippedBait || state.time < (item.restUntil ?? 0)) continue;
          if (distance(boat, item) > 270 || distance(point, item) > 141) continue;
          if (distance(point, item) - 43 < score) {
            best = item;
            score = distance(point, item) - 43;
          }
        }
      }
      return best;
    }

    function cast(x, y) {
      if (state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (state.line) return fish();
      const target = chooseTarget(x, y);
      const maxRange = 250 + state.equippedRod * 29;
      const point = { x, y };
      if (target && species[target.species].boss) return harpoon(target.id);
      if (distance(point, state.boat) > maxRange && (!target || distance(target, state.boat) > maxRange)) {
        return refuse("Move closer to cast there", { x, y });
      }
      if (!target) return refuse("Try a ripple or a moving shadow", { x, y });
      const data = species[target.species];
      if (state.equippedRod < data.requiredRod) {
        state.seen[target.species] = true;
        return refuse("This shape needs a " + gear.rod.levels[data.requiredRod - 1].name, { x: target.x, y: target.y, species: target.species });
      }
      if (!eligibleWater(target)) {
        return refuse("Your boat needs better gear to fish these waters", { x: target.x, y: target.y });
      }
      const bait = state.bait[state.equippedBait] > 0 ? state.equippedBait : "none";
      if (bait !== "none") state.bait[bait]--;
      state.line = {
        x: target.x, y: target.y, phase: "waiting", depth: 0.48, elapsed: 0,
        targetId: target.id, species: target.species, bait, rod: state.equippedRod,
        biteAt: 1.10 + random() * 1.25 - (bait === data.bait ? 0.23 : 0),
        biteWindow: data.rare ? 1.24 : 1.74,
      };
      signal("cast", "", { x: target.x, y: target.y, species: target.species });
      return true;
    }

    function maintainLine(dt) {
      const line = state.line;
      if (!line) return;
      const target = entities.get(line.targetId);
      if (!visible(target)) return endLine("The shadow disappeared", "gone");
      line.elapsed += dt;
      placeLine(target);
      if (distance(target, state.boat) > 360 + (line.rod ?? state.equippedRod) * 37) {
        return endLine("You sailed beyond the line", "range");
      }
      if (line.phase === "towing") {
        if (line.breakAt !== null && line.elapsed >= line.breakAt) {
          return endLine("The line snapped", "break");
        }
        if (line.elapsed >= line.togetherUntil) land(target, line.quality);
        return;
      }
      if (line.phase === "waiting" && line.elapsed >= line.biteAt) {
        line.phase = "bite";
        signal("bite", "", { x: line.x, y: line.y, species: line.species });
      }
      if (line.elapsed > line.biteAt + line.biteWindow) endLine("The bite passed", "missed");
    }

    function placeLine(target) {
      const boat = state.boat;
      const placement = 0.68 + state.line.depth * 0.66;
      state.line.x = boat.x + (target.x - boat.x) * placement;
      state.line.y = boat.y + (target.y - boat.y) * placement;
    }

    function adjustLine(delta) {
      if (!state.line || !Number.isFinite(delta) || delta === 0) return false;
      const line = state.line;
      line.depth = clamp(line.depth + Math.sign(delta) * 0.12, 0.04, 0.96);
      const target = entities.get(line.targetId);
      if (target) placeLine(target);
      return true;
    }

    function fish() {
      const line = state.line;
      if (!line || line.phase === "towing") return false;
      const target = entities.get(line.targetId);
      if (!visible(target)) return endLine("The shadow disappeared", "gone");
      const age = line.elapsed - line.biteAt;
      if (age < -0.31) return endLine("Too early. Wait for the splash.", "early");
      const data = species[target.species];
      const quality = age < 0 ? 0.35 * (1 + age / 0.31) : clamp(1 - Math.abs(age - 0.15) / line.biteWindow, 0, 1);
      const baitBonus = line.bait === data.bait ? 0.16 : 0;
      const rod = line.rod ?? state.equippedRod;
      const probability = clamp(data.chance + quality * 0.47 + (rod - 1) * 0.15 + baitBonus, 0.02, 0.99);
      const firstCatch = state.catches === 0 && target.species === "reeffry" && quality > 0.53;
      if (!firstCatch && random() >= probability) return endLine("It shook free", "slip");
      if (!data.tug) return land(target, quality);
      line.phase = "towing";
      line.quality = quality;
      line.togetherUntil = line.elapsed + data.tug;
      const breakChance = Math.max(0.01, (data.rare ? 0.31 : 0.18) - quality * 0.29 - (rod - data.requiredRod) * 0.10);
      line.breakAt = random() < breakChance ? line.elapsed + data.tug * (0.37 + random() * 0.31) : null;
      signal("tug", "The line is towing the boat", { x: target.x, y: target.y, species: target.species });
      return true;
    }

    function endLine(message, reason) {
      const line = state.line;
      if (!line) return false;
      const target = entities.get(line.targetId);
      if (species[line.species].rare) {
        mark(target);
        if (!target) marks.add(line.targetId);
        if (reason !== "wrecked") message += " · The rare encounter is over";
      } else if (target) {
        target.restUntil = state.time + 1.1;
      }
      state.line = null;
      signal("escape", message, { x: line.x, y: line.y, species: line.species, reason });
      return true;
    }

    function land(target, quality) {
      const data = species[target.species];
      if (data.rare || data.boss) mark(target);
      else target.restUntil = state.time + 2.6;
      state.line = null;
      state.catches++;
      state.inventory[target.species]++;
      state.seen[target.species] = true;
      state.known[target.species] = true;
      if (target.species === "drowncoil") state.materials.pearl += 2;
      signal("catch", data.name + " caught", { x: target.x, y: target.y, species: target.species, quality });
      return true;
    }

    function harpoon(id) {
      const boss = state.boss;
      const target = entities.get(id ?? boss?.id);
      if (!boss || target?.id !== boss.id || !visible(target)) return refuse("The Drowncoil is out of reach");
      if (!state.gear.harpoon) return refuse("A Harpoon Rig can bring down a Drowncoil", { x: target.x, y: target.y, species: target.species });
      if (distance(target, state.boat) > 365) return refuse("Sail closer to the Drowncoil", { x: target.x, y: target.y, species: target.species });
      if (state.time < harpoonAt) return false;
      harpoonAt = state.time + 0.67;
      boss.health = Math.max(0, boss.health - 1);
      signal("harpoon", "", { x: target.x, y: target.y, fromX: state.boat.x, fromY: state.boat.y, hit: true, species: target.species });
      if (!boss.health) {
        state.boss = null;
        land(target, 1);
      }
      return true;
    }

    function refuse(message, extra) {
      signal("notice", message, extra);
      return false;
    }

    function pay(cost) {
      if (Object.entries(cost).some(([id, n]) => (id === "credits" ? state.credits : state.materials[id]) < n)) return false;
      for (const [id, n] of Object.entries(cost)) {
        if (id === "credits") state.credits -= n;
        else state.materials[id] -= n;
      }
      return true;
    }

    function identify(id, item) {
      if (!species[id] || !state.seen[id] || state.known[id]) return false;
      if (!state.gear.sounder) return refuse("A Field Lens identifies nearby silhouettes");
      state.known[id] = true;
      signal("discovery", species[id].name + " added to the journal", { species: id, x: item?.x, y: item?.y });
      return true;
    }

    function interact(action, id) {
      const data = Object.hasOwn(species, id) ? species[id] : null;
      switch (action) {
        case "cancelLine":
          return endLine("Line reeled in", "reeled");
        case "harpoon":
          return harpoon(id);
        case "identify":
          return identify(id);
        case "selectBait":
          if (!Object.hasOwn(baits, id)) return false;
          if (id !== "none" && !state.bait[id]) return refuse("You're out of " + baits[id].name);
          state.equippedBait = id;
          return true;
        case "equipRod": {
          const rank = Number(id);
          if (!Number.isInteger(rank) || rank < 1 || rank > state.gear.rod) return false;
          state.equippedRod = rank;
          return true;
        }
        case "harvest":
          if (!data || !state.inventory[id] || !data.material) return false;
          state.inventory[id]--;
          state.materials[data.material] += data.amount;
          state.credits += data.salvage;
          signal("harvest", "+" + data.amount + " " + materials[data.material].name + " · +" + data.salvage + " crowns", { species: id });
          return true;
        case "tame":
          if (!data || !state.inventory[id] || !data.companion || state.tamed[id]) return false;
          state.inventory[id]--;
          state.tamed[id] = true;
          state.companion = id;
          state.passiveIn = 0;
          signal("tame", data.name + " now sails alongside you", { species: id, x: state.boat.x, y: state.boat.y });
          return true;
        case "equipCompanion":
          if (id !== "none" && (!data || !state.tamed[id])) return false;
          state.companion = id === "none" ? null : id;
          state.passiveIn = 0;
          return true;
      }
      if (!["sell", "buyBait", "buyGear", "repair"].includes(action)) return false;
      if (!atPort()) return refuse("Sail to Mosslight Mooring to trade");
      switch (action) {
        case "sell":
          if (!data || !state.inventory[id]) return false;
          state.inventory[id]--;
          state.credits += data.value;
          signal("purchase", "Sold " + data.name + " · +" + data.value + " crowns", { species: id });
          return true;
        case "buyBait":
          if (!Object.hasOwn(baits, id) || id === "none") return false;
          if (!pay({ credits: baits[id].price })) return refuse("You need more crowns");
          state.bait[id]++;
          signal("purchase", baits[id].name + " added to your tackle");
          return true;
        case "buyGear": {
          const level = Object.hasOwn(gear, id) ? gear[id].levels[state.gear[id]] : null;
          if (!level) return false;
          if (id === "harpoon" && !state.gear.keel) return refuse("Install a Braced Keel before the Harpoon Rig");
          if (!pay(level.cost)) return refuse("You need more materials or crowns");
          state.gear[id]++;
          if (id === "rod") state.equippedRod = state.gear.rod;
          if (id === "keel" || id === "draft") {
            const increased = id === "keel" ? 34 : 12;
            state.boat.hull += increased;
            state.boat.maxHull += increased;
          }
          signal("purchase", level.name + " fitted");
          return true;
        }
        case "repair": {
          const cost = getRepairCost();
          if (!cost) return false;
          if (!pay({ credits: cost })) return refuse("You need more crowns");
          state.boat.hull = state.boat.maxHull;
          signal("purchase", "The hull is patched");
          return true;
        }
      }
      return false;
    }

    function serialize() {
      return {
        version: 1, seed, rng, time: state.time, boat: { ...state.boat },
        gear: { ...state.gear }, equippedRod: state.equippedRod,
        inventory: { ...state.inventory }, materials: { ...state.materials },
        bait: { ...state.bait }, equippedBait: state.equippedBait, credits: state.credits,
        seen: { ...state.seen }, known: { ...state.known }, tamed: { ...state.tamed },
        companion: state.companion, passiveIn: state.passiveIn, catches: state.catches,
        marks: [...marks], rareClock: [...rareClock], line: state.line && { ...state.line },
        boss: state.boss && { id: state.boss.id, health: state.boss.health },
      };
    }

    return { state, update, biomeAt, atPort, getRepairCost, cast, fish, adjustLine, interact, serialize };
  }

  globalThis.HushWorld = { create, biomes, materials, baits, gear, species };
}());
