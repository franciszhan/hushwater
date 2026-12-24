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
    reef: { name: "Coral Garden", color: "#3fb8b0", description: "Clear bright shallows over living coral" },
    mangrove: { name: "Rootwater", color: "#6b7a3a", description: "Brown, still water among drowned roots" },
    ice: { name: "Frostmere", color: "#a9c9d6", description: "Pale cold water under drifting ice" },
    volcano: { name: "Cinderwater", color: "#5a2f2a", description: "Hot water over black sand and glowing vents" },
    marsh: { name: "Reedmere", color: "#8a9a62", description: "Knee-deep water, reeds and mist" },
    canyon: { name: "The Sunken Stair", color: "#2f7fa6", description: "A long, narrow chasm of deep clear water" },
  };

  // Six things, each with one job. Everything a catch, a wreck or a chest gives is one of these.
  //   scale   small fish            -> first gear and light hulls
  //   fiber   weed, sinew and hide  -> sails, lines and fast hulls
  //   plate   shell and carapace    -> keels, armour and heavy hulls
  //   pearl   rare and deep animals -> everything late and fine
  //   salvage sunk raiders, wrecks  -> guns and warships
  //   glimmer shiny catches         -> decorations
  const materials = {
    scale: { name: "Scales", description: "From small fish. First gear and light hulls" },
    fiber: { name: "Sinew & fiber", description: "Weed, sinew and hide. Sails, lines and fast hulls" },
    plate: { name: "Shell plates", description: "Shell and carapace. Keels, armour and heavy hulls" },
    pearl: { name: "Tide pearls", description: "From rare and deep-water animals. Everything late and fine" },
    salvage: { name: "Salvage", description: "Iron and timber from sunk raiders and wrecks. Guns and warships" },
    glimmer: { name: "Glimmer", description: "The shine off a shiny catch. Pays for decorations" },
  };
  // Materials that no longer exist, and what an old save's stock of each turns into (kept id, how many old for one new).
  const mergedMaterials = { chitin: ["plate", 1], hide: ["fiber", 1], ink: ["pearl", 2], frost: ["pearl", 2] };

  const baits = {
    none: { name: "Bare hook", description: "A plain hook that any small fish might take.", price: 0 },
    worm: { name: "Sea Worm", description: "Draws small fish, leaf-finned rays, and other light swimmers.", price: 2 },
    shrimp: { name: "Reef Shrimp", description: "Draws shellbacks, swift swimmers, and many ribbon eels.", price: 4 },
    glow: { name: "Glow Slug", description: "A faint light for unusual newts and creatures of the deep.", price: 6 },
  };

  // Every gear level names the player level it opens at (`level`) and what it is built from.
  const gear = {
    rod: {
      name: "Fishing rods", description: "A better rod improves your odds and holds a heavier catch.",
      levels: [
        { name: "Reed Rod", level: 1, description: "Bread-and-butter tackle for the shelf.", cost: {} },
        { name: "Spinetip Rod", level: 2, description: "A stronger line for Mossbacks and Ribbonscales.", cost: {} },
        { name: "Glassline Rod", level: 6, description: "A weighted line for the bigger things of the kelp and the current.", cost: {} },
        { name: "Stormwire Rod", level: 14, description: "Braided sinew. Holds what bites back.", cost: {} },
        { name: "Abyssal Rod", level: 24, description: "For the things of the trench, the ice and the cinder water.", cost: {} },
      ],
    },
    sail: {
      name: "Sail", description: "Adds speed and lets the boat cross the running current.",
      levels: [
        { name: "Windcloth Sail", level: 3, description: "Cross the Ravel Current and sail faster everywhere.", cost: { credits: 40, scale: 8 } },
        { name: "Stormcloth Sail", level: 12, description: "Sinew-edged cloth that holds a harder wind. Faster again.", cost: { credits: 220, fiber: 22 } },
        { name: "Skysilk Sail", level: 28, description: "Woven from deep-water thread. The fastest cloth there is.", cost: { credits: 700, fiber: 46, pearl: 10 } },
      ],
    },
    draft: {
      name: "Shallow hull", description: "Ride high enough to make it over limestone shelves.",
      levels: [{ name: "Shallow Hull", level: 4, description: "Enter Chalk Shoals and gain a little hull strength.", cost: { credits: 35, scale: 6, plate: 2 } }],
    },
    keel: {
      name: "Keel", description: "Braces the little boat for the darkest water.",
      levels: [
        { name: "Braced Keel", level: 6, description: "Enter Blackglass Trench with a sturdier ship.", cost: { credits: 60, plate: 6, fiber: 3 } },
        { name: "Ironbound Keel", level: 16, description: "Shell plate over salvage iron. A much stronger hull.", cost: { credits: 300, plate: 22, salvage: 12 } },
        { name: "Leviathan Keel", level: 32, description: "Ribbed with shell and pearl. Very little breaks it.", cost: { credits: 800, plate: 40, fiber: 24, pearl: 10 } },
      ],
    },
    cannon: {
      name: "Ship's gun", description: "Scroll to the gun and click to fire. Built from catches and pirate salvage.",
      levels: [
        { name: "Swivel Gun", level: 1, description: "A small bow gun. Enough to answer a raider.", cost: {} },
        { name: "Deck Cannon", level: 4, description: "Hits twice as hard and reaches further.", cost: { credits: 50, scale: 8, plate: 4 } },
        { name: "Long Nine", level: 8, description: "A long barrel bound in shell. For cutters and forts.", cost: { credits: 110, plate: 12, salvage: 5 } },
        { name: "Chain Battery", level: 13, description: "Sinew-wrapped breech, quick to load, heavy shot.", cost: { credits: 200, fiber: 16, salvage: 10 } },
        { name: "Clockwork Loader", level: 19, description: "Loads and fires by itself at any enemy in range.", cost: { credits: 340, pearl: 5, plate: 14, salvage: 16 } },
        { name: "Seafire Culverin", level: 26, description: "Pearl-charged shot that bursts wide. Fires by itself.", cost: { credits: 540, pearl: 10, plate: 16, salvage: 24 } },
        { name: "Frostglass Lance", level: 35, description: "A cold bolt that goes straight through one hull and into the next.", cost: { credits: 820, pearl: 18, salvage: 34 } },
        { name: "Leviathan's Voice", level: 45, description: "The last gun. It pierces, it bursts, and it does not wait to be asked.", cost: { credits: 1300, pearl: 30, fiber: 24, salvage: 50 } },
      ],
    },
    sounder: {
      name: "Field lens", description: "Identify nearby creatures and fill out the field journal.",
      levels: [{ name: "Field Lens", level: 2, description: "Records silhouettes, favorite bait and habitat, and shows what lies on the sea floor from further off.", cost: { credits: 15, scale: 3 } }],
    },
  };
  // What each sail and keel level adds (index = levels owned).
  const sailSpeed = [0, 65, 95, 120];
  const keelHull = [0, 34, 94, 204];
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
      companion: null, requiredRod: 4, size: 560, chance: 0, boss: true, depth: 0.81, hp: 12, strike: { every: 2.1, count: 1, radius: 62, warn: 1.0, harm: 22 }, pace: 74,
    },
    knotmother: {
      name: "Knotmother", rarity: "Apex",
      description: "One eye the width of the boat, and more arms than anyone has finished counting. It was asleep until the hook touched it.",
      habitat: "The floor of the Blackglass Trench", water: ["trench"], bait: "none",
      material: "pearl", amount: 8, value: 160, salvage: 70,
      companion: null, requiredRod: 4, size: 760, chance: 0, boss: true, depth: 0.9, motion: "jelly", hp: 18, strike: { every: 2.4, count: 2, radius: 46, warn: 1.25, harm: 18 }, pace: 34,
    },
    palechoir: {
      name: "Pale Choir", rarity: "Apex",
      description: "A drift of white flesh, all mouths and red eyes. The mouths open together and no sound comes out.",
      habitat: "The floor of the Blackglass Trench", water: ["trench"], bait: "none",
      material: "pearl", amount: 8, value: 150, salvage: 66,
      companion: null, requiredRod: 4, size: 640, chance: 0, boss: true, depth: 0.9, motion: "jelly", hp: 15, strike: { every: 2.9, count: 3, radius: 58, warn: 1.7, harm: 16 }, pace: 46,
    },
    raider: {
      name: "Wreckrunner", rarity: "Hostile",
      description: "A scavenger in fast water. Give its bow a wide berth.",
      habitat: "Ravel Current", water: ["current"], bait: "none",
      material: null, amount: 0, value: 0, salvage: 0,
      companion: null, requiredRod: 4, size: 69, chance: 0, hostile: true, depth: 0,
      hp: 2, sight: 340, speed: 112, guns: 1, reach: 175, reload: 3.4, harm: 6, loot: { salvage: 1, credits: 6 },
    },
    corsair: {
      name: "Corsair Cutter", rarity: "Hostile",
      description: "A raider captain's boat. It keeps its distance and uses its gun.",
      habitat: "Ravel Current", water: ["current"], bait: "none",
      material: null, amount: 0, value: 0, salvage: 0,
      companion: null, requiredRod: 4, size: 128, chance: 0, hostile: true, depth: 0,
      hp: 8, sight: 470, speed: 98, guns: 1, reach: 235, reload: 2.7, harm: 9, bar: true, loot: { salvage: 4, credits: 30 },
    },
    flagship: {
      name: "The Gallows Tide", rarity: "Hostile",
      description: "The flagship of the raider fleet. Three guns to a side.",
      habitat: "Ravel Current", water: ["current"], bait: "none",
      material: null, amount: 0, value: 0, salvage: 0,
      companion: null, requiredRod: 4, size: 250, chance: 0, hostile: true, depth: 0,
      hp: 24, sight: 560, speed: 62, guns: 3, reach: 290, reload: 3.6, harm: 11, bar: true, loot: { salvage: 10, credits: 120, pearl: 2 },
    },
    fort: {
      name: "Raider Fort", rarity: "Hostile",
      description: "A gun tower on an island. It cannot chase you, and it does not need to.",
      habitat: "Islands", water: ["shelf"], bait: "none",
      material: null, amount: 0, value: 0, salvage: 0,
      companion: null, requiredRod: 4, size: 90, chance: 0, hostile: true, depth: 0,
      hp: 14, sight: 430, speed: 0, guns: 2, reach: 300, reload: 3.1, harm: 9, bar: true, loot: { salvage: 7, credits: 70, pearl: 1 },
    },
  };

  // What each level of the ship's gun does. Shot flies flat and fast (`speed`) out to `range`, then bursts over `blast`.
  // `auto` fires by itself; `pierce` goes on through whatever it hits.
  // Sleepers are a few boat lengths, not the size of an island: it is enough when it is under you.
  Object.assign(legacySpecies.knotmother, { size: 330, level: 30 });
  Object.assign(legacySpecies.palechoir, { size: 300, level: 38 });
  Object.assign(legacySpecies.drowncoil, { size: 270, level: 24 });
  Object.assign(legacySpecies.corsair, { level: 12 });
  Object.assign(legacySpecies.flagship, { level: 28 });
  Object.assign(legacySpecies.fort, { level: 16 });
  legacySpecies.raider.level = 5;
  // A hit should cost something. Shell damage (was 6 / 9 / 11 / 9) and what a sleeper's blow does (was 22 / 18 / 16).
  legacySpecies.raider.harm = 8;
  legacySpecies.corsair.harm = 13;
  legacySpecies.flagship.harm = 16;
  legacySpecies.fort.harm = 13;
  legacySpecies.drowncoil.strike.harm = 28;
  legacySpecies.knotmother.strike.harm = 23;
  legacySpecies.palechoir.strike.harm = 20;
  const RAM_HARM = 12; // a raider's bow, was 8
  // The old world. Its machines still walk the streets they were built to keep.
  legacySpecies.rustwarden = {
    name: "Rust Warden", rarity: "Relic",
    description: "A machine from before the water. It walks the drowned streets very slowly, tending something that is no longer there.",
    habitat: "The Drowned City", water: [], bait: "none", material: null, amount: 0, value: 0, salvage: 0,
    companion: null, requiredRod: 9, size: 230, chance: 0, machine: true, plan: "robot", depth: 0.7, speed: 9,
    palette: ["#5f8f84", "#27443f", "#a9c9b4", "#ffb14a"],
  };
  legacySpecies.custodian = {
    ...legacySpecies.knotmother, name: "The Custodian", rarity: "Apex",
    description: "The last of the city's keepers, taller than its towers were wide. One eye still lights when something crosses its street.",
    habitat: "The Drowned City", water: [], material: "plate", amount: 12, value: 220, salvage: 90,
    size: 320, level: 45, hp: 30, plan: "robot", motion: undefined, pace: 22,
    strike: { every: 2.8, count: 3, radius: 50, warn: 1.3, harm: 26 },
    palette: ["#6f7f8a", "#232c36", "#b9c7c9", "#ff5a3a"],
  };
  // Lair bosses: found by chance, each in a place made for it. They are meant to be hard.
  legacySpecies.keptone = {
    ...legacySpecies.knotmother, name: "The Kept One", rarity: "Apex",
    description: "White from snout to tail, and older than the gate that was built to hold it. The sea round it has no colour left.",
    habitat: "Behind the Pale Gate", water: [], material: "pearl", amount: 16, value: 400, salvage: 120,
    size: 300, level: 40, hp: 46, plan: "eel", motion: undefined, pace: 84, depth: 0.5,
    strike: { every: 1.5, count: 4, radius: 54, warn: 0.9, harm: 30 },
    palette: ["#f6f4ee", "#b8bcc6", "#ffffff", "#d8241a"],
  };
  legacySpecies.hundredth = {
    ...legacySpecies.knotmother, name: "The Hundredth Watcher", rarity: "Apex",
    description: "Ninety-nine small stone figures stand in the shallows with their bowls. The hundredth is not small, and it is not asleep for long.",
    habitat: "Among the Watchers", water: [], material: "plate", amount: 12, value: 260, salvage: 90,
    size: 280, level: 26, hp: 34, plan: "robot", motion: undefined, pace: 30, depth: 0.5,
    strike: { every: 1.9, count: 3, radius: 58, warn: 1.0, harm: 26 },
    palette: ["#6f7a5c", "#2c3626", "#a9b48a", "#ffb648"],
  };
  for (const id of ["drowncoil", "knotmother", "palechoir", "custodian"]) legacySpecies[id].hp = Math.round(legacySpecies[id].hp * 1.5);
  // A friendly sail: a floating port. Come alongside and dock.
  legacySpecies.merchant = {
    name: "The Kettle & Shell", rarity: "Friendly",
    description: "A kitchen and tea house built on the back of an old turtle, lanterns all round the rail. It trades and feeds whoever finds it.",
    habitat: "Open water", water: [], bait: "none", material: null, amount: 0, value: 0, salvage: 0,
    companion: null, requiredRod: 9, size: 210, chance: 0, vessel: true, depth: 0, speed: 22,
  };
  // Colours the Lamplighter can wear.
  const looks = {
    hat: ["#efe4c6", "#f0c040", "#d9d2c0", "#3a3f4a", "#b8563a", "#7fb0a8"],
    scarf: ["#e2452c", "#f2b33a", "#2f9a8a", "#3b6fd0", "#b44ad0", "#f2f0e6"],
    coat: ["#27407a", "#2c5a48", "#5a2f4a", "#3a3a3e", "#8a5a2a", "#a8322c"],
  };
  const weapon = [
    { damage: 1, reload: 0.7, range: 360, blast: 40, speed: 920 },
    { damage: 2, reload: 0.65, range: 400, blast: 46, speed: 950 },
    { damage: 3, reload: 0.6, range: 460, blast: 52, speed: 980 },
    { damage: 4, reload: 0.5, range: 490, blast: 58, speed: 1000 },
    { damage: 4, reload: 0.42, range: 520, blast: 60, speed: 1020, auto: true },
    { damage: 6, reload: 0.4, range: 560, blast: 74, speed: 1040, auto: true },
    { damage: 8, reload: 0.36, range: 620, blast: 70, speed: 1080, auto: true, pierce: true },
    { damage: 11, reload: 0.3, range: 680, blast: 86, speed: 1100, auto: true, pierce: true },
  ];

  // Things that come up from the sea floor and are kept for their own sake.
  const curios = {
    bell: { name: "Drowned Bell", description: "It still rings, once, when the boat turns for home." },
    compass: { name: "Sleeping Compass", description: "The needle points down." },
    mask: { name: "Tide Mask", description: "A face of green bronze with shells for eyes." },
    astrolabe: { name: "Salt Astrolabe", description: "Set for stars that are not in this sky." },
    figure: { name: "Cut Figurehead", description: "A woman with a fish's patience, sawn off at the waist." },
    amphora: { name: "Sealed Amphora", description: "Something inside moves when it is tilted. Nobody has opened it." },
    coin: { name: "Moon Coin", description: "Silver on one side. The other side has never been struck." },
    lantern: { name: "Wreck Lantern", description: "It was found lit." },
    idol: { name: "Knot Idol", description: "Eight arms in black stone, and room in the middle for an eye." },
    chart: { name: "Wax Chart", description: "A map of this sea with the islands in other places." },
    hook: { name: "Bone Hook", description: "As long as an oar. Made for something, by someone." },
    crown: { name: "Kelp Crown", description: "Gold wire grown through with weed that will not die." },
    glass: { name: "Captain's Glass", description: "Looking through it, the water is always calm." },
    horn: { name: "Fog Horn", description: "Blow it and the birds come down to look." },
  };

  // What lies on the sea floor to be raised: what it is called, what it mostly gives (the first always, one of the
  // rest as well), and how likely a curio is to come up with it.
  const digKinds = {
    wreck: { name: "Sunken wreck", gives: ["salvage", "plate", "fiber"], curio: 0.3 },
    cache: { name: "Buried cache", gives: ["scale", "pearl", "plate", "fiber"], curio: 0.4 },
    relic: { name: "Drowned relic", gives: ["plate", "pearl", "salvage"], curio: 0.65 },
  };

  // ---- the animals of the three new waters ---------------------------------------------------------------------
  // Same shape as a bestiary row: a body plan, four colours (base, dark, light, accent) and switches. They have no
  // painted poster yet; the 3D body is built from `plan` and `palette`.
  const newcomers = (() => {
    const grades = { C: ["Common", 0.44, 1], U: ["Uncommon", 0.30, 0.55], R: ["Rare", 0.16, 1], X: ["Colossal", 0.10, 0.3] };
    const motions = { fish: "fish", shark: "fish", eel: "coil", ray: "ray", crab: "crab", jelly: "jelly", newt: "newt", nautilus: "shell", urchin: "shell", clam: "shell" };
    const likes = { fish: "worm", shark: "shrimp", eel: "shrimp", ray: "worm", crab: "worm", jelly: "glow", newt: "glow", nautilus: "glow", urchin: "none", clam: "glow" };
    const out = {};
    const add = (id, name, plan, biome, size, grade, material, rod, value, palette, o, description) => {
      const [rarity, chance, spawn] = grades[grade];
      const rare = grade === "R" || grade === "X";
      out[id] = {
        name, rarity, spawn, description, habitat: biomes[biome].name, biome, water: [biome], bait: likes[plan], material,
        amount: 1 + rod + (rare ? 2 : 0), value, salvage: Math.round(value * 0.5), companion: null, requiredRod: rod,
        size, chance: chance - (rod - 1) * 0.02, depth: ["crab", "urchin", "clam"].includes(plan) ? 0.7 : 0.5, rare,
        tug: size > 90 ? 2.2 + rod * 0.6 : undefined, motion: motions[plan], plan, fierce: o.fierce || 0, shoal: o.shoal, palette, look: o,
      };
    };
    // Cinderwater: black sand, vents, heat. Pale things that live on the vents and dark things that hunt in the glow.
    add("cinderfry", "Cinder Fry", "fish", "volcano", 18, "C", "scale", 1, 12, ["#2a2422", "#0e0b0a", "#6a5a52", "#ff7a2a"], { half: 44, shoal: ["#2a2422", "#ff7a2a", "#0e0b0a", "#ffb04a"] }, "Black as the sand, with one ember-coloured stripe. A shoal of them looks like sparks going the wrong way.");
    add("ventcrab", "Vent Crab", "crab", "volcano", 64, "U", "plate", 2, 34, ["#efe6d8", "#a8988a", "#ffffff", "#e0502a"], {}, "White and blind and furred with bristles. It farms what grows in the hot water and never leaves the vent.");
    add("kilnbell", "Kiln Bell", "jelly", "volcano", 58, "C", "fiber", 2, 22, ["#f08a3a", "#8a2a14", "#ffd8a0", "#fff0c0"], { glow: "#ff9a3a" }, "It rides the warm water up from a vent, cools, sinks and goes round again.");
    add("ashray", "Ash Ray", "ray", "volcano", 96, "U", "fiber", 3, 48, ["#4a4444", "#1e1a1a", "#8a8280", "#ff6a2a"], { mark: "spots" }, "It lies under a skin of ash with only its eyes out, and shakes it off in a grey cloud when it goes.");
    add("slageel", "Slag Eel", "eel", "volcano", 128, "R", "pearl", 4, 110, ["#3a1e1a", "#140808", "#c84a1e", "#ffc04a"], { fierce: 2, glow: "#ff7a2a" }, "The cracks along its sides glow like cooling iron. It waits in a vent chimney with its mouth open.");
    add("obsidianshark", "Obsidian Shark", "shark", "volcano", 260, "R", "pearl", 5, 170, ["#1a1a20", "#050508", "#4a4a58", "#ff5a2a"], { fierce: 3, eye: "#ff8a3a" }, "Glass-black and edged. It circles the hot water where everything else comes to get warm.");
    // Reedmere: knee-deep, still, full of stems. Small things in the reeds and one thing waiting for them.
    add("mistnewt", "Mist Newt", "newt", "marsh", 40, "C", "fiber", 1, 9, ["#9ab08a", "#4a6048", "#e0ecc8", "#f0d86a"], {}, "It hangs just under the surface with its nostrils out, and is gone the moment a shadow crosses it.");
    add("bogwhelk", "Bog Whelk", "nautilus", "marsh", 34, "C", "plate", 1, 8, ["#8a6a48", "#4a3420", "#d8c098", "#6a8a4a"], {}, "It climbs a reed stem every morning and comes down it every night, and that is its whole world.");
    add("sedgepike", "Sedge Pike", "fish", "marsh", 104, "U", "scale", 2, 32, ["#7a8a4a", "#34401e", "#d8dca0", "#c89a3a"], { fierce: 1, half: 40, mark: "saddle" }, "A green stick among green sticks, pointed at whatever is about to swim past.");
    // The Sunken Stair: a clear deep chasm with life on every ledge.
    add("ledgeurchin", "Ledge Urchin", "urchin", "canyon", 36, "C", "plate", 1, 10, ["#5a3a8a", "#241440", "#b89ae0", "#f0e8ff"], {}, "Every ledge of the Stair has a row of them, spines out, like something left to dry.");
    add("stairnautilus", "Stair Nautilus", "nautilus", "canyon", 70, "U", "plate", 2, 30, ["#f0e0c8", "#a85a2a", "#ffffff", "#d8402a"], {}, "It goes down the Stair at dawn and up it at dusk, one chamber of air at a time.");
    add("wallclam", "Wall Clam", "clam", "canyon", 60, "U", "pearl", 2, 36, ["#3a8ab0", "#14405a", "#a8e0f0", "#f0d86a"], {}, "Its lips are bluer than the water. It shuts when the boat's shadow reaches it, a ledge at a time.");
    add("bluegrouper", "Stair Grouper", "fish", "canyon", 118, "U", "scale", 2, 38, ["#2a5a9a", "#102a50", "#8ab8e8", "#f0e0a0"], { half: 60, belly: 0.7, mark: "spots" }, "It keeps one ledge and one cave all its life and comes to the mouth of it to look at you.");
    add("chasmglider", "Chasm Glider", "ray", "canyon", 210, "R", "fiber", 3, 70, ["#2a4a7a", "#0e1e3a", "#9ac0e8", "#ffffff"], {}, "It flies the length of the Stair without moving a wing, on the water that pours down it.");
    add("stairwatcher", "Stairwatcher", "eel", "canyon", 132, "R", "pearl", 3, 78, ["#2a6a6a", "#0c2a2c", "#8ad8c8", "#f0f06a"], { fierce: 2, eye: "#f0f06a" }, "Only the head shows, at a crack in the wall. The rest of it goes back further than the crack does.");
    return out;
  })();

  if (globalThis.HushBestiary?.portray && typeof document !== 'undefined') Object.entries(newcomers).forEach(([id, row], k) => { if (row.palette && !(globalThis.HushAssets || {})[id]) globalThis.HushBestiary.portray(id, row.plan, row.palette, row.look || {}, 320 + k); });
  const fauna = { ...(globalThis.HushCreatureCatalog || {}), ...(globalThis.HushBestiary?.catalog || {}), ...newcomers };
  const boats = globalThis.HushBoats;
  // Experience needed to stand at a level: 14(L-1)^2 + 0.6(L-1)^3. Level 2 is two catches (15), level 5 is 262,
  // level 10 is 1571, level 30 is 26,407 and level 50, the cap, is 104,203: quick at first, a long goal at the end.
  const MAX_LEVEL = 50;
  const xpForLevel = (level) => { const n = clamp(level, 1, MAX_LEVEL) - 1; return Math.round(14 * n * n + 0.6 * n * n * n); };
  const levelFor = (xp) => { let level = 1; while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++; return level; };
  // One companion at a time.
  const FLEET_MAX = 1;
  const HARPOON_LEVEL = 5, HARPOON_COOLDOWN = 1.6, HARPOON_REACH = 300;
  // Turtles and big fish are harpoon work: a line will not lift them.
  const heavy = (data) => !data.boss && !data.hostile && !data.vessel && (data.plan === "turtle" || data.motion === "turtle" || data.size >= 140);
  const NET_LEVEL = 3, NET_COOLDOWN = 2.5, NET_REACH = 170, NET_RADIUS = 55;
  const legends = globalThis.HushLegends?.catalog || {};
  const legendIds = Object.keys(legends);
  const species = { ...legacySpecies, ...fauna, ...legends };

  // ---- the companion's skill -----------------------------------------------------------------------------------
  // One befriended animal swims with the boat, and what kind of animal it is decides what it is good for. `stat` is
  // the number the rules read (see `perksOf`), `value` what an ordinary one gives; a rare one gives half as much
  // again and a legend twice.
  const skills = {
    shellback: { name: "Shellback", icon: "hull", stat: "hullPct", value: 0.2, text: (v) => "+" + pct(v) + "% hull" },
    digger: { name: "Digger", icon: "dig", stat: "dig", value: 0.4, text: (v) => "The winch raises finds " + pct(v) + "% faster" },
    linebiter: { name: "Line biter", icon: "rod", stat: "reel", value: 0.25, text: (v) => "A fish on the line tires " + pct(v) + "% faster" },
    luckyschool: { name: "Lucky school", icon: "luck", stat: "luck", value: 0.08, text: (v) => "+" + pct(v) + "% chance that a hook sets" },
    slipstream: { name: "Slipstream", icon: "sail", stat: "speed", value: 0.1, text: (v) => "+" + pct(v) + "% boat speed" },
    lantern: { name: "Lantern", icon: "eye", stat: "sight", value: 0.5, text: (v) => "Rare and shiny animals are spotted from " + pct(v) + "% further away" },
    blood: { name: "Blood in the water", icon: "gun", stat: "damage", value: 0.2, text: (v) => "+" + pct(v) + "% shot damage" },
    lee: { name: "Leviathan's lee", icon: "shield", stat: "guard", value: 0.3, text: (v) => "Storm seas and rams do " + pct(v) + "% less harm" },
    quickstudy: { name: "Quick study", icon: "xp", stat: "xp", value: 0.15, text: (v) => "+" + pct(v) + "% experience" },
    inkcloud: { name: "Ink cloud", icon: "eye", stat: "stealth", value: 0.3, text: (v) => "Raiders see the boat from " + pct(v) + "% less far and lose it sooner" },
    pearlsense: { name: "Pearl sense", icon: "pearl", stat: "pearl", value: 0.25, text: (v) => "About one catch in " + Math.max(1, Math.round(1 / v)) + " comes with a pearl" },
    warden: { name: "Warden", icon: "shield", stat: "ward", value: 3, text: (v) => "Every 12 seconds it rams one attacker for " + v + " damage" },
    mender: { name: "Mender", icon: "hull", stat: "mend", value: 0.25, text: (v) => "The hull mends by 1 every " + Math.round(1 / v) + " seconds at sea" },
  };
  function pct(v) { return Math.round(v * 100); }
  const SKILL_OF_KIND = {
    turtle: "shellback", crab: "digger", shrimp: "digger", eel: "linebiter", coil: "linebiter", ray: "slipstream", jelly: "lantern",
    shark: "blood", whale: "lee", frog: "quickstudy", newt: "quickstudy", squid: "inkcloud", clam: "pearlsense", nautilus: "pearlsense",
    urchin: "pearlsense", shell: "pearlsense", croc: "warden", star: "mender", slug: "mender",
  };
  function companionSkill(id) {
    const data = Object.hasOwn(species, id) ? species[id] : null;
    if (!data) return null;
    const kind = data.plan || data.motion || "fish";
    // A fish with teeth is a small shark as far as the gun crew is concerned; the rest bring luck.
    const key = SKILL_OF_KIND[kind] || (data.fierce ? "blood" : "luckyschool");
    const skill = skills[key];
    const strong = data.legend ? 2 : data.rare ? 1.5 : 1;
    const value = skill.stat === "ward" ? Math.round(skill.value * strong) : Math.round(skill.value * strong * 1000) / 1000;
    return { key, name: skill.name, text: skill.text(value), icon: skill.icon, stat: skill.stat, value };
  }

  // The same table as plain data, for the interface.
  const skillTable = Object.fromEntries(Object.entries(skills).map(([key, skill]) => [key, { key, name: skill.name, icon: skill.icon, stat: skill.stat, value: skill.value, text: skill.text(skill.value) }]));

  // ---- the trophy forge ----------------------------------------------------------------------------------------
  // The Lamplighter's four big pieces of kit: rod, hat, mask and robe, a ladder of six each. A rung is made from the
  // trophy of one particular animal (`state.trophies`), needs the rung below it, and replaces it when worn: the
  // numbers are each rung's own, not added to the one before. `look` is for the renderer.
  const FORGE_SLOTS = ["rod", "hat", "mask", "robe"];
  const forge = (() => {
    const out = [];
    const rung = (slot, id, name, level, crowns, materials, trophies, stats, colors, text) => {
      const n = out.filter((item) => item.slot === slot).length;
      out.push({ id, slot, rung: n + 1, name, text, level, needs: { crowns, materials, trophies }, stats, from: n ? out[out.length - 1].id : null,
        look: { style: n + 1, color: colors[0], accent: colors[1] } });
    };
    // Rod: how fast a fish on the line tires, and luck.
    rung("rod", "rod-flintjaw", "Flintjaw Gaff-Rod", 5, 80, { fiber: 6 }, { flintjaw: 1 }, { reel: 0.1 }, ["#8a7a5a", "#d8d2c0"], "A reed rod with a Flintjaw's jawbone lashed on for a gaff.");
    rung("rod", "rod-tassel", "Tassel-wound Rod", 11, 200, { fiber: 14 }, { stormtassel: 1 }, { reel: 0.2, luck: 0.03 }, ["#3f5f8a", "#e8d24a"], "Wound from butt to tip with the streamers of a Stormtassel.");
    rung("rod", "rod-sailspear", "Sailspear Bill Rod", 14, 450, { fiber: 18, plate: 6 }, { sailspear: 2 }, { reel: 0.3, luck: 0.05 }, ["#2a4a6a", "#c8d8e8"], "Two Sailspear bills spliced end to end. It does not bend much.");
    rung("rod", "rod-narwhal", "Narwhal Tusk Rod", 24, 900, { fiber: 24, pearl: 4 }, { narwhal: 1 }, { reel: 0.42, luck: 0.07 }, ["#f0ece0", "#8ab8d8"], "One spiral tusk, drilled for the line.");
    rung("rod", "rod-drowncoil", "Drowncoil Sinew Rod", 30, 1600, { fiber: 30, pearl: 8 }, { drowncoil: 1 }, { reel: 0.55, luck: 0.1 }, ["#2a2a3a", "#7affd8"], "Strung with sinew from the Drowncoil. It pulls back by itself.");
    rung("rod", "rod-keptone", "Kept One's Whisker", 42, 2600, { pearl: 16, glimmer: 2 }, { keptone: 1 }, { reel: 0.75, luck: 0.14 }, ["#f6f4ee", "#d8241a"], "A single white whisker from behind the Pale Gate, as long as the boat.");
    // Hat: hull points and how much of every blow is turned.
    rung("hat", "hat-ribbon", "Ribbonscale Hat", 5, 80, { scale: 10 }, { ribbonscale: 1 }, { hull: 25 }, ["#4a8a8a", "#e8d8a0"], "The old straw hat, covered in Ribbonscale hide.");
    rung("hat", "hat-hawkbill", "Hawkbill Shell Hat", 12, 220, { plate: 12 }, { hawkbill: 2 }, { hull: 60, armor: 0.04 }, ["#7a5a3a", "#e8c070"], "Overlapping Hawkbill shell, brim to crown.");
    rung("hat", "hat-leatherback", "Leatherback Helm", 16, 460, { plate: 20, fiber: 10 }, { leatherback: 1, tombshell: 1 }, { hull: 110, armor: 0.08 }, ["#2f3a44", "#a8b8b0"], "Leatherback hide over a Tombshell dome. It gives, and comes back.");
    rung("hat", "hat-rootcroc", "Rootcroc Scute Hat", 24, 920, { plate: 30, fiber: 16 }, { rootcroc: 2 }, { hull: 170, armor: 0.12 }, ["#4a5a2a", "#c8b860"], "Two Rootcrocs' worth of back armour, laid like roof tiles.");
    rung("hat", "hat-hundredth", "Hundredth Watcher's Bowl", 30, 1650, { plate: 40, pearl: 6 }, { hundredth: 1 }, { hull: 250, armor: 0.16 }, ["#6f7a5c", "#ffb648"], "The stone bowl the Hundredth Watcher held, worn upside down. It is heavier than it looks.");
    rung("hat", "hat-choir", "Pale Choir Bell", 40, 2700, { plate: 50, pearl: 14 }, { palechoir: 1 }, { hull: 360, armor: 0.22 }, ["#f0eee8", "#c8241a"], "Whatever the Pale Choir was made of, cast into a bell. A blow on it makes no sound.");
    // Mask: experience, how far off the rare ones are spotted, and how close wary animals let the boat come.
    rung("mask", "mask-plume", "Plumethread Veil", 5, 70, { fiber: 5 }, { plumethread: 1 }, { xp: 0.05, sight: 0.1 }, ["#e8e0d0", "#c86a8a"], "A veil of Plumethread hung from the brim.");
    rung("mask", "mask-bowrider", "Bowrider Mask", 10, 200, { fiber: 10, scale: 10 }, { bowrider: 2 }, { xp: 0.06, sight: 0.15, quiet: 0.1 }, ["#3a6a9a", "#f0f0e8"], "A smooth blue face cut from Bowrider hide. Fish take it for one of their own.");
    rung("mask", "mask-skycloak", "Skycloak Visor", 15, 440, { fiber: 20, pearl: 2 }, { skycloak: 1 }, { xp: 0.08, sight: 0.2, quiet: 0.15 }, ["#1e2a44", "#e8e4d0"], "A strip of Skycloak wing with two slits. It sees through glare.");
    rung("mask", "mask-snowwhale", "Snow-whale Bone Mask", 24, 900, { pearl: 6, fiber: 20 }, { snowwhale: 1 }, { xp: 0.12, sight: 0.3, quiet: 0.2 }, ["#f4f4f0", "#6aa8c8"], "Carved from one plate of Snow-whale jaw. It is cold to wear.");
    rung("mask", "mask-deeparm", "Deep-arm Mask", 36, 1600, { pearl: 12, salvage: 20 }, { deeparm: 1 }, { xp: 0.16, sight: 0.4, quiet: 0.25 }, ["#5a2a4a", "#ff8a5a"], "One sucker ring from a Deep-arm, with a face painted round the hole.");
    rung("mask", "mask-kun", "Kun's Face", 44, 2600, { pearl: 20, glimmer: 4 }, { kun: 1 }, { xp: 0.25, sight: 0.5, quiet: 0.3 }, ["#12283a", "#f0c03a"], "A mask with a fish's brow and a bird's beak, feathered with the one pinion the Kun dropped.");
    // Robe: boat speed and shot damage.
    rung("robe", "robe-caiman", "Caiman-hide Coat", 6, 90, { plate: 6 }, { reedcaiman: 1 }, { speed: 0.04, damage: 0.06 }, ["#5a6a3a", "#d8c890"], "A short coat of Reed Caiman belly hide. It sheds water.");
    rung("robe", "robe-corsair", "Corsair's Coat", 12, 220, { salvage: 8, plate: 6 }, { corsair: 1 }, { speed: 0.06, damage: 0.12 }, ["#25201f", "#8f2a22"], "Taken off a Corsair Cutter with its powder horn still in the pocket.");
    rung("robe", "robe-hammerhead", "Hammerhead Mantle", 20, 480, { salvage: 14, plate: 12 }, { hammerhead: 1, fort: 1 }, { speed: 0.09, damage: 0.2 }, ["#4a5560", "#d9a83a"], "Hammerhead skin, buttoned with fort iron.");
    rung("robe", "robe-gallows", "Gallows Greatcoat", 28, 950, { salvage: 30, pearl: 3 }, { gallows: 1 }, { speed: 0.12, damage: 0.3 }, ["#1a1c20", "#d83a2a"], "The captain's coat from The Gallows Tide. The gun crews work faster for it.");
    rung("robe", "robe-knotmother", "Knotmother Silk Robe", 34, 1700, { salvage: 36, plate: 20 }, { knotmother: 1 }, { speed: 0.16, damage: 0.42 }, ["#5a1e3a", "#f0a0b8"], "Woven from what the Knotmother was knotted out of.");
    rung("robe", "robe-custodian", "Custodian's Mantle", 46, 2800, { salvage: 50, glimmer: 3 }, { custodian: 1 }, { speed: 0.2, damage: 0.6 }, ["#6f7f8a", "#ff5a3a"], "Plates from the Custodian's shoulders on a long grey cloak. Its one eye is the clasp.");
    return out;
  })();
  const forgeById = Object.fromEntries(forge.map((item) => [item.id, item]));
  // What an item still lacks, as short keys: `level`, `from` (the rung below), `port`, `crowns`, a material id, or
  // `trophy:<id>`. Owned items lack nothing.
  function forgeMissing(state, item) {
    const missing = [];
    if (state.forged.includes(item.id)) return missing;
    if (state.level < item.level) missing.push("level");
    if (item.from && !state.forged.includes(item.from)) missing.push("from");
    if ((state.credits || 0) < item.needs.crowns) missing.push("crowns");
    for (const [id, n] of Object.entries(item.needs.materials)) if ((state.materials[id] || 0) < n) missing.push(id);
    for (const [id, n] of Object.entries(item.needs.trophies)) if ((state.trophies[id] || 0) < n) missing.push("trophy:" + id);
    if (!state.dockAt && !state.nearPort) missing.push("port");
    return missing;
  }
  function forgeState(state) {
    return forge.map((item) => {
      const owned = state.forged.includes(item.id), missing = forgeMissing(state, item);
      return { id: item.id, owned, worn: state.worn[item.slot] === item.id, can: !owned && missing.length === 0, missing };
    });
  }
  // Everything the companion and the four worn items add, as one set of numbers.
  function perksOf(companion, worn) {
    const sum = { hull: 0, hullPct: 0, reel: 0, damage: 0, speed: 0, luck: 0, xp: 0, armor: 0, quiet: 0, guard: 0, dig: 0, sight: 0, stealth: 0, pearl: 0, ward: 0, mend: 0 };
    for (const slot of FORGE_SLOTS) {
      const item = forgeById[worn?.[slot]];
      if (item) for (const [stat, value] of Object.entries(item.stats)) sum[stat] += value;
    }
    const skill = companion ? companionSkill(companion) : null;
    if (skill) sum[skill.stat] += skill.value;
    return sum;
  }
  // What a trophy is called: an animal's name, or the ship it came off.
  const trophyNames = { gallows: "The Gallows Tide's bow gun", corsair: "Corsair's swivel", fort: "Fort iron" };
  const TROPHY_OF_WRECK = { flagship: "gallows", corsair: "corsair", fort: "fort" };

  // Animals that live on the bottom: when alarmed they settle and bury themselves instead of running.
  function bottomOf(data) {
    if (data.boss || data.hostile || data.shoal || data.size > 160) return false;
    return ["crab", "shell", "ray", "newt"].includes(data.motion) || ["crab", "star", "slug", "ray", "shrimp"].includes(data.plan);
  }
  // How a creature takes the boat: calm ones ignore it, skittish ones dart off a little way,
  // elusive ones dive and outrun a hull that comes at them fast.
  function temperOf(data) {
    if (data.boss || data.hostile) return "calm";
    if (data.rare && data.size < 400) return "elusive";
    if (data.size > 30 && ["fish", "ray", "coil"].includes(data.motion)) return "skittish";
    return "calm";
  }

  const swimProfiles = {
    fish: { pace: 0.52, span: 0.98, turn: 0.29 },
    newt: { pace: 0.33, span: 0.71, turn: 0.18 },
    ray: { pace: 0.27, span: 1.0, turn: 0.15 },
    jelly: { pace: 0.22, span: 0.63, turn: 0.09 },
    shell: { pace: 0.21, span: 0.51, turn: 0.13 },
    coil: { pace: 0.39, span: 1.07, turn: 0.27 },
    leviathan: { pace: 0.16, span: 0.90, turn: 0.08 },
    crab: { pace: 0.30, span: 0.5, turn: 0.5 },
    turtle: { pace: 0.24, span: 0.8, turn: 0.10 },
    whale: { pace: 0.22, span: 0.9, turn: 0.07 },
    croc: { pace: 0.20, span: 0.7, turn: 0.12 },
  };

  const CHUNK = 610;
  // How hot the sea floor must be for a vent field, and half the width of the Stair in units of its fault field.
  const HEAT_EDGE = 0.83, STAIR_HALF = 0.022;
  // One trading junk to every block of this many chunks each way; and how many groups a unit of water density deals.
  const TRADE_CELL = 10, GROUPS_PER_SLOT = 0.6;
  const PORT = { x: -285, y: 105, name: "Mosslight Mooring", radius: 172 };
  const ISLANDS = [
    { id: "moss-cliff", x: -530, y: -80, size: 310, radius: 105, angle: -0.15, variant: 0, feature: "turtles" },
    { id: "moor-rock", x: -377, y: 88, size: 126, radius: 35, angle: 0.18, variant: 1 },
    { id: "south-ledge", x: -740, y: 253, size: 322, radius: 111, angle: 0.11, variant: 0, feature: "chest" },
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

  // ---- materials: fold the old ones into the six that are kept -------------------------------------------------
  // Shell is shell and skin is sinew. Ink and frost glass were the deep and the cold: from rare or strong animals they
  // become pearls (half as many), from common ones they become what the animal is otherwise made of.
  for (const data of Object.values(species)) {
    const old = data.material;
    if (old === "chitin") data.material = "plate";
    else if (old === "hide") data.material = "fiber";
    else if (old === "ink" || old === "frost") {
      if (data.rare || data.requiredRod >= 3) { data.material = "pearl"; data.amount = Math.max(1, Math.ceil(data.amount / 2)); }
      else data.material = old === "ink" ? "fiber" : "scale";
    }
  }
  const keptMaterial = (id) => (Object.hasOwn(materials, id) ? id : mergedMaterials[id]?.[0] || "scale");

  // ---- the ecosystem -------------------------------------------------------------------------------------------
  // docs/ecosystem.md explains this in plain words. In short: every species has a trophic role, a level band, the
  // waters it lives in, a depth band and a group size; every place has a danger level; and what is dealt into a
  // chunk is drawn from the species of that water whose band is near that level, in a pyramid of numbers.
  const ROLES = ["shoaler", "grazer", "forager", "bottom", "drifter", "ambusher", "hunter", "apex"];
  const PREY = new Set(["shoaler", "grazer", "forager", "bottom", "drifter"]);
  // Animals of the old waters that also live in the new ones.
  const settlers = {
    marsh: ["lanternfrog", "mudskip", "spitfish", "reedcaiman", "mudbaron", "pancake"],
    canyon: ["glider", "seamrunner", "cobaltdarter", "arrowsquid", "copperkite", "ribbonscale"],
    volcano: ["emberwisp", "duskbulb"],
  };
  for (const [water, ids] of Object.entries(settlers)) for (const id of ids) if (species[id] && !species[id].water.includes(water)) species[id].water = [...species[id].water, water];

  // Where the derivation below reads an animal wrongly.
  const roleFix = {
    cairnback: "apex", mossback: "grazer", lilyray: "forager", lanternnewt: "forager", ribbonscale: "hunter",
    skycloak: "forager", leatherback: "grazer", hawkbill: "grazer", narwhal: "hunter", snowwhale: "apex", soundingwhale: "apex",
    whiskerking: "ambusher", flintjaw: "hunter", parrotbeak: "grazer", kettlepuff: "grazer", wallclam: "grazer", bogwhelk: "grazer",
  };
  function roleOf(id, data) {
    if (data.boss || data.hostile || data.vessel || data.machine) return null;
    if (roleFix[id]) return roleFix[id];
    const plan = data.plan, motion = data.motion, fierce = data.fierce || 0;
    if (data.rarity === "Colossal" || data.size >= 400 || fierce >= 3) return "apex";
    if (fierce || plan === "shark" || plan === "croc") return ["croc", "turtle", "crab", "shrimp", "eel"].includes(plan) || data.look?.lure ? "ambusher" : "hunter";
    if (motion === "coil" && data.rare) return "ambusher";
    if (data.shoal || id === "reeffry" || (data.size <= 30 && motion === "fish")) return "shoaler";
    if (plan === "squid") return data.size >= 120 ? "hunter" : "forager";
    if (motion === "jelly") return "drifter";
    if (["crab", "shrimp", "star", "urchin"].includes(plan) || motion === "crab") return "bottom";
    if (["turtle", "slug", "clam", "nautilus"].includes(plan) || motion === "shell" || motion === "turtle") return "grazer";
    if (plan === "whale") return "hunter";
    if (motion === "newt" || motion === "ray" || motion === "coil") return "forager";
    if (data.rare || data.size >= 120) return "hunter";
    return data.size >= 60 ? "forager" : "grazer";
  }
  // The player level each rod arrives at: an animal's level starts from the rod it needs.
  const ROD_AT = [1, 2, 6, 14, 24, 40];
  const RARITY_STEP = { Common: 0, Uncommon: 0.15, Rare: 0.35, Colossal: 0.6, Legend: 0.5 };
  const RARITY_WEIGHT = { Common: 1, Uncommon: 0.6, Rare: 0.3, Colossal: 0.12 };
  // The lowest level at which each water is ever found: nothing that lives only there can be weaker than that.
  const WATER_FLOOR = { shelf: 1, kelp: 1, shoal: 1, current: 2, mangrove: 3, marsh: 3, reef: 3, trench: 5, canyon: 6, ice: 12, volcano: 16 };
  // How much danger each water adds to what the distance from home already gives.
  const WATER_SHIFT = { shelf: 0, kelp: 0, shoal: 0, reef: -1, marsh: 0, mangrove: 1, current: 2, canyon: 2, ice: 3, trench: 4, volcano: 6 };
  // The pyramid of numbers: the share of spawn groups each role takes where all of them are present.
  const ROLE_SHARE = { shoaler: 0.26, grazer: 0.24, forager: 0.17, bottom: 0.14, drifter: 0.08, ambusher: 0.05, hunter: 0.045, apex: 0.015 };
  // Each water bends the pyramid a little toward what it is rich in.
  const WATER_BIAS = {
    reef: { shoaler: 1.3, grazer: 1.2 }, kelp: { grazer: 1.3 }, shoal: { bottom: 1.6 }, mangrove: { ambusher: 1.6, bottom: 1.3 },
    marsh: { forager: 1.4, ambusher: 1.3 }, current: { shoaler: 1.2, hunter: 1.5, bottom: 0.5 }, trench: { drifter: 1.8, hunter: 1.3, ambusher: 1.4, grazer: 0.5 },
    canyon: { hunter: 1.2, drifter: 1.2 }, ice: { shoaler: 1.4, hunter: 1.3 }, volcano: { bottom: 1.8, grazer: 0.5, ambusher: 1.4 },
  };
  // Spawn groups to a chunk (610 across): the rich shallows are crowded, the deep is nearly empty.
  const WATER_DENSITY = { reef: 3.4, marsh: 3.4, mangrove: 3.2, kelp: 3.0, shelf: 2.6, shoal: 2.6, canyon: 2.6, current: 2.2, ice: 2.2, volcano: 2.0, trench: 1.8 };
  const SHALLOW_WATER = new Set(["marsh", "shoal", "reef", "mangrove"]);
  const DEEP_WATER = new Set(["current", "trench", "canyon"]);
  const bandOf = (data) => (bottomOf(data) || ["urchin", "clam"].includes(data.plan) ? "bottom" : data.depth < 0.35 ? "surface" : data.depth < 0.6 ? "mid" : data.depth < 0.8 ? "deep" : "abyss");
  // How each kind keeps company:
  //   solitary  one animal
  //   pair      two adults
  //   family    one adult (now and then an alpha) and 2 to 4 young that follow it
  //   school    6 to 14 of one size moving together (a species the renderer already draws as a shoal is one body)
  //   herd      3 to 6 adults and 1 or 2 young behind one leader, which is an alpha one time in three
  function habitOf(id, data, role) {
    if (data.rare || data.legend || role === "apex" || role === "ambusher") return "solitary";
    if (role === "shoaler") return "school";
    if (role === "grazer") return data.size >= 100 ? "herd" : "family";
    if (role === "forager") return data.size >= 90 ? "pair" : "family";
    if (role === "bottom") return data.size < 50 ? "family" : "pair";
    if (role === "drifter") return data.size < 70 ? "school" : "pair";
    return data.plan === "whale" ? "herd" : "pair";
  }
  const HABIT_SIZE = { solitary: [1, 1], pair: [2, 2], family: [3, 5], school: [6, 14], herd: [5, 9] };
  // Young, grown and the rare big one: how large each is beside its species' size, and what it does to its level.
  const AGES = { baby: { size: [0.45, 0.65], level: -2 }, adult: { size: [0.85, 1.15], level: 0 }, alpha: { size: [1.35, 1.6], level: 3 } };
  const ALPHA_CHANCE = 1 / 12;
  for (const [id, data] of Object.entries(species)) {
    const role = roleOf(id, data);
    if (!role) continue;
    const rod = clamp(data.requiredRod | 0, 1, 5);
    const step = clamp(0.5 * clamp((data.size - 20) / 240, 0, 1) + (RARITY_STEP[data.rarity] ?? 0), 0, 1);
    const floor = Math.min(...(data.water.length ? data.water : ["shelf"]).map((water) => WATER_FLOOR[water] ?? 1));
    data.role = role;
    data.level = clamp(Math.max(floor, Math.round(ROD_AT[rod - 1] + (ROD_AT[rod] - ROD_AT[rod - 1]) * step)), 1, MAX_LEVEL);
    // `level` is the weakest it is ever met. Further out the same animal is older and stronger, up to the cap.
    data.levelMax = MAX_LEVEL;
    data.band = bandOf(data);
    data.habit = habitOf(id, data, role);
    data.groupSize = data.habit === "school" && (data.shoal || id === "reeffry") ? [1, 1] : HABIT_SIZE[data.habit];
  }
  // What can be dealt into each water. Legends keep to their landmarks and are placed there, not drawn.
  const residents = Object.fromEntries(Object.keys(biomes).map((water) => [water,
    Object.keys(species).filter((id) => {
      const data = species[id];
      if (!data.role || data.legend || !data.water.includes(water)) return false;
      // The old giants have no body for shallow water: they keep to the deep.
      if (data.size > 150 && !data.plan && !DEEP_WATER.has(water)) return false;
      return !(SHALLOW_WATER.has(water) && data.band === "abyss");
    }),
  ]));

  // The danger level of a place: 1 to 5 inside a thousand units of home, one more for every 250 after that, and the
  // water's own shift. The first 600 are held down so that nothing there can be more than the first rod can learn on.
  function dangerAt(biome, far) {
    const base = far < 1000 ? 1 + far / 250 : 5 + (far - 1000) / 250;
    return clamp(Math.min(base + (WATER_SHIFT[biome] ?? 0), 3 + Math.max(0, far - 600) / 50), 1, MAX_LEVEL);
  }
  // Mutants: 3 in 100 near home, 12 in 100 far out, 20 in 100 in the cinder water.
  const mutantRateAt = (biome, far) => (biome === "volcano" ? 0.2 : 0.03 + 0.09 * clamp((far - 600) / 6000, 0, 1));

  // What lives at a point of a given water. `weight` sums to 1 over the species; `roles` over the roles present.
  function ecologyOf(biome, x, y) {
    const far = Math.hypot(x, y);
    const danger = dangerAt(biome, far);
    // Nothing that bites inside 600; hunters come in gradually over the next 400.
    const wild = clamp((far - 600) / 400, 0, 1);
    const raw = [];
    const sum = {};
    for (const id of residents[biome] || []) {
      const data = species[id];
      if (far < 600 && (data.requiredRod > 2 || data.fierce || !PREY.has(data.role))) continue;
      let weight;
      if (data.level > danger) {
        // Above this place: a bell that falls off within a few levels, and a thin tail so that now and then
        // something turns up that cannot be caught yet.
        const gap = (data.level - danger) / 2.5;
        weight = Math.exp(-0.5 * gap * gap) + 0.03 * wild;
      } else {
        // At or below this place: it lives here. The animals whose own level is nearest are a little the commoner,
        // so far water is not simply near water with bigger numbers on it.
        weight = 1 / (1 + (danger - data.level) / 12);
      }
      weight *= RARITY_WEIGHT[data.rarity] ?? 0.3;
      if (SHALLOW_WATER.has(biome) && data.band === "deep") weight *= 0.3;
      if (weight <= 0) continue;
      raw.push([id, data, weight]);
      sum[data.role] = (sum[data.role] || 0) + weight;
    }
    const prey = [...PREY].reduce((total, role) => total + (sum[role] || 0), 0);
    const share = {};
    let total = 0;
    for (const role of ROLES) {
      if (!sum[role]) continue;
      let part = ROLE_SHARE[role] * (WATER_BIAS[biome]?.[role] ?? 1);
      // Predators are only as many as there is of them at this level, and only where there is something to eat.
      if (!PREY.has(role)) part *= wild * Math.min(1, sum[role] / 0.35) * Math.min(1, prey / 0.5);
      if (part <= 0) continue;
      share[role] = part;
      total += part;
    }
    const roles = {};
    for (const role of Object.keys(share)) roles[role] = share[role] / total;
    const list = raw.filter(([, data]) => roles[data.role])
      .map(([id, data, weight]) => ({ id, role: data.role, level: clamp(Math.round(danger), data.level, data.levelMax), weight: roles[data.role] * weight / sum[data.role] }))
      .sort((a, b) => b.weight - a.weight);
    return { biome, level: Math.round(danger), danger, roles, species: list, mutantRate: mutantRateAt(biome, far), density: WATER_DENSITY[biome] ?? 2.4 };
  }
  // The world made last answers `HushWorld.ecology(x, y)`: which water lies at a point depends on its seed.
  let latestWorld = null;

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
    const ranks = counts(gear, { rod: 1, cannon: 1 }, save?.gear);
    // Saves from before the gun had eight levels: the old fourth gun was the one that fires by itself.
    if (save && !save.rev && ranks.cannon >= 4) ranks.cannon = 5;
    for (const id of Object.keys(gear)) ranks[id] = clamp(ranks[id], id === "rod" || id === "cannon" ? 1 : 0, gear[id].levels.length);
    const owned = { skiff: true };
    for (const id of Array.isArray(save?.boats) ? save.boats : []) if (boats.byId[id]) owned[id] = true;
    const boatId = owned[save?.boatId] ? save.boatId : "skiff";
    let maxHull = 100 + keelHull[ranks.keel] + ranks.draft * 12 + boats.byId[boatId].hull;
    const flags = (catalog, list) => Object.fromEntries((Array.isArray(list) ? list : []).filter((id) => catalog[id]).map((id) => [id, true]));
    const startXp = Math.max(0, coordinate(save?.xp));
    const marks = new Set(Array.isArray(save?.marks) ? save.marks.filter((id) => typeof id === "string") : []);
    // An old save's chitin, hide, ink and frost glass are folded into what they became.
    const stock = counts(materials, {}, save?.materials);
    for (const [old, [kept, per]] of Object.entries(mergedMaterials)) {
      const had = save?.materials?.[old];
      if (Number.isFinite(had) && had > 0) stock[kept] += Math.floor(had / per);
    }
    const tamed = records(species, save?.tamed);
    // Everyone ever befriended, and the one that swims with the boat. An old save's fleet of three becomes friends,
    // and its first member the companion.
    const oldFleet = Array.isArray(save?.fleet) ? save.fleet : [];
    const friends = [...(Array.isArray(save?.friends) ? save.friends : []), ...oldFleet, ...Object.keys(tamed).filter((id) => tamed[id])]
      .filter((id, i, list) => typeof id === "string" && tamed[id] === true && list.indexOf(id) === i);
    const companion = Array.isArray(save?.friends) ? (friends.includes(save.companion) ? save.companion : null)
      : oldFleet.find((id) => friends.includes(id)) ?? (friends.includes(save?.companion) ? save.companion : null);
    // The forge: what has been made, what is worn (one per slot), and the trophies still in the hold.
    const forged = (Array.isArray(save?.forged) ? save.forged : []).filter((id, i, list) => forgeById[id] && list.indexOf(id) === i);
    const worn = Object.fromEntries(FORGE_SLOTS.map((slot) => { const id = save?.worn?.[slot]; return [slot, forged.includes(id) && forgeById[id].slot === slot ? id : null]; }));
    const trophies = Object.fromEntries(Object.entries(save?.trophies && typeof save.trophies === "object" ? save.trophies : {})
      .filter(([id, n]) => (species[id] || trophyNames[id]) && Number.isFinite(n) && n >= 1).map(([id, n]) => [id, Math.floor(n)]));
    { const start = perksOf(companion, worn); maxHull = Math.round((maxHull + start.hull) * (1 + start.hullPct)); }
    const state = {
      seed, time: Math.max(0, coordinate(save?.time)),
      boat: {
        x: coordinate(save?.boat?.x), y: coordinate(save?.boat?.y),
        angle: coordinate(save?.boat?.angle, -0.63), vx: 0, vy: 0,
        hull: clamp(coordinate(save?.boat?.hull, maxHull), 1, maxHull), maxHull,
      },
      port: { ...PORT },
      gear: ranks, equippedRod: clamp(coordinate(save?.equippedRod, ranks.rod), 1, ranks.rod) | 0,
      inventory: counts(species, {}, save?.inventory), materials: stock,
      bait: counts(baits, { worm: 7, shrimp: 3, glow: 2 }, save?.bait),
      equippedBait: Object.hasOwn(baits, save?.equippedBait) ? save.equippedBait : "worm",
      credits: Math.max(0, coordinate(save?.credits, 18)) | 0,
      seen: records(species, save?.seen), known: records(species, save?.known), tamed,
      friends, companion, forged, worn, trophies, tow: null,
      schools: [], creatures: [], islands: [], biome: "shelf", blocked: null, drift: { x: 0, y: 0 }, nearPort: false,
      tool: "rod", xp: startXp, level: levelFor(startXp), boatId, boats: owned,
      decos: flags(boats.decos, save?.decos), wearing: flags(boats.decos, save?.wearing),
      caught: save?.caught && typeof save.caught === "object" ? Object.fromEntries(Object.entries(save.caught).filter(([id, n]) => species[id] && Number.isFinite(n))) : {},
      line: null, boss: null, wrecked: 0, sinking: false, shots: [], landmarks: [], reload: 1, sunk: Math.max(0, coordinate(save?.sunk)), catches: Math.max(0, coordinate(save?.catches)),
      passiveIn: Math.max(0, coordinate(save?.passiveIn)),
      // The net in the air (null when it is not), and how far its cooldown has run (1 = ready).
      net: null, netReady: 1, harpoonReady: 1,
      // Things on the sea floor near the boat, the one under the hull, the one being raised, and what has been kept.
      dread: 0, dockAt: null, flotsam: [], escort: [],
      look: Object.fromEntries(Object.keys(looks).map((part) => [part, looks[part].includes(save?.look?.[part]) ? save.look[part] : looks[part][0]])),
      quests: Array.isArray(save?.quests) ? save.quests.filter((q) => q && ["catch", "sink", "raise", "net"].includes(q.kind) && q.need > 0 && (!q.species || species[q.species])).slice(0, 3)
        .map((q) => ({ ...q, reward: { ...q.reward, ...(q.reward?.material ? { material: keptMaterial(q.reward.material) } : {}) } })) : [],
      // The tug of war once something strong is hooked (see `startReel`). Never saved.
      reel: null,
      // What the sea is doing just now (see `maintainEvents`), the sky over the boat, and how rough it is (0..1).
      event: null, storm: 0, weather: { kind: "clear", amount: 0, storm: 0, wind: [0.2, 0] },
      // Hull repairs owed to the boat by The Kettle & Shell.
      favour: Math.max(0, coordinate(save?.favour)) | 0,
      digs: [], digSite: null, digging: null, curios: flags(curios, save?.curios), raised: Math.max(0, coordinate(save?.raised)),
    };

    const chunks = new Map();
    // Things an event has put in the water: they are not part of any chunk and go when the event has gone.
    const guests = { schools: [], creatures: [], digs: [] };
    // Sites a message in a bottle has pointed out.
    const charted = new Set();
    const entities = new Map();
    const rareClock = new Map(Array.isArray(save?.rareClock) ? save.rareClock.filter((entry) => Array.isArray(entry)) : []);
    let currentChunk = "";
    let lastGate = "";
    let gateNoticeAt = -10;
    const openWater = { x: 0, y: 0 };
    let fireAt = -10;
    let netAt = -10, harpoonAt = -10;
    let shotId = 0;
    let stillHint = -100;
    let digHint = -100;
    let towFresh = true;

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
      entity("trench-drowncoil", "knotmother", trench.x * 0.91, trench.y * 0.91, 2.5, seed),
    ];
    // Two things to find early: a ring of standing stones near home, and old bones over the first sleeper.
    const fixedLandmarks = [
      { id: "home-ring", kind: "ring", x: 372, y: -268, angle: 0.4, scale: 1 },
      { id: "trench-bones", kind: "bones", x: trench.x * 0.91 + 60, y: trench.y * 0.91 - 30, angle: 1.1, scale: 1.25 },
    ];
    // Two lairs with a fixed place, so they can be found: the Watchers across the home water, the Pale Gate far behind it.
    {
      const far = Math.hypot(trench.x, trench.y) || 1, ux = trench.x / far, uy = trench.y / far;
      const lair = (id, kind, boss, x, y, angle) => {
        fixedLandmarks.push({ id, kind, x, y, angle, scale: 1 });
        fixedCreatures.push(entity(id + "/boss", boss, x + (kind === "gate" ? 70 * Math.sin(angle) : 0), y - (kind === "gate" ? 70 * Math.cos(angle) : 0), angle, seed));
      };
      lair("first-watchers", "watchers", "hundredth", -uy * 1900, ux * 1900, 0.6);
      lair("first-gate", "gate", "keptone", -ux * 3600, -uy * 3600, Math.atan2(-ux, uy));
    }
    for (let k = 1.5; k < 4; k += 0.1) {
      const x = trench.x * k, y = trench.y * k;
      if (Math.hypot(x, y) < 3000 || !["trench", "current"].includes(biomeAt(x, y))) continue;
      fixedLandmarks.push({ id: "old-city", kind: "metropolis", x, y, angle: 0.3, scale: 1 });
      fixedCreatures.push(entity("old-city/custodian", "custodian", x + 126 * (Math.cos(0.3) - Math.sin(0.3)), y + 126 * (Math.sin(0.3) + Math.cos(0.3)), 1, seed));
      for (let n = 0; n < 4; n++) fixedCreatures.push(entity("old-city/warden" + n, "rustwarden", x + Math.cos(n * 1.7) * 380, y + Math.sin(n * 1.7) * 380, n, seed));
      break;
    }
    // The water by the mooring is where the rod is learned: what lives there is up most of the time.
    for (const item of fixedSchools) item.showing = 0.85;
    if (legends.wenyao) fixedCreatures.push(entity("home-wenyao", "wenyao", 404, -246, 2.2, seed));
    // One small cache a short sail from the mooring, in water any hull can reach, so the winch is learned early.
    const fixedDigs = [];
    for (let k = 0; k < 16 && !fixedDigs.length; k++) {
      const a = rotation + 0.9 + k * 0.39, x = Math.cos(a) * 455, y = Math.sin(a) * 455;
      if (biomes[biomeAt(x, y)].gear || distance({ x, y }, PORT) < 330 || distance({ x, y }, fixedLandmarks[0]) < 190) continue;
      if (ISLANDS.some((island) => distance(island, { x, y }) < island.radius + 90)) continue;
      fixedDigs.push({ id: "home-cache", kind: "cache", tier: 1, x, y, angle: a, progress: 0, done: false, tell: 0 });
    }

    refreshNeighborhood();
    if (save?.line && entities.get(save.line.targetId)?.species === save.line.species &&
        ["waiting", "bite"].includes(save.line.phase) && Number.isFinite(save.line.elapsed)) {
      state.line = { ...save.line };
    }
    state.biome = biomeAt(state.boat.x, state.boat.y);
    state.nearPort = atPort();
    state.seen.cairnback = true;

    const rig = () => boats.byId[state.boatId];
    // What the companion and the worn kit add (see `perksOf`), worked out again only when one of them changes.
    let perkKey = null, perkSum = null;
    function perks() {
      const key = (state.companion || "") + "|" + FORGE_SLOTS.map((slot) => state.worn[slot] || "").join(",");
      if (key !== perkKey) { perkKey = key; perkSum = perksOf(state.companion, state.worn); }
      return perkSum;
    }
    // The most hull the boat can have: keel, draft and the hull itself, the hat's points on top, then the companion's
    // share. `how` says what happens to the hull it has: "fill" mends it, "add" gives it the increase, and otherwise it
    // keeps the same fraction (so swapping companions back and forth mends nothing).
    function syncHull(how) {
      const p = perks(), boat = state.boat, before = boat.maxHull;
      const most = Math.round((100 + keelHull[state.gear.keel] + state.gear.draft * 12 + rig().hull + p.hull) * (1 + p.hullPct));
      boat.maxHull = most;
      if (how === "fill") boat.hull = most;
      else if (how === "add") boat.hull = clamp(boat.hull + Math.max(0, most - before), 0, most);
      else if (most !== before) boat.hull = boat.hull <= 0 ? 0 : clamp(Math.round(boat.hull * most / before), 1, most);
    }
    state.equippedRod = state.gear.rod;

    function syncRod(announce) {
      const rank = Math.max(1, gear.rod.levels.filter((item) => (item.level || 1) <= state.level).length);
      if (rank <= state.gear.rod) return;
      state.gear.rod = state.equippedRod = rank;
      if (announce) signal("rod", "Your rod is now the " + gear.rod.levels[rank - 1].name + ". Stronger creatures will hold on it.", { rank, name: gear.rod.levels[rank - 1].name, x: state.boat.x, y: state.boat.y });
    }
    function gainXp(amount) {
      if (!Number.isFinite(amount)) return 0;
      amount = Math.round(amount * (1 + perks().xp));
      state.xp += amount;
      const level = levelFor(state.xp);
      if (level > state.level) {
        // Everything that opened between the old level and the new one: hulls, gear, and the net at level 3.
        const opened = [];
        const within = (n) => n > state.level && n <= level;
        for (const boat of boats.list) if (within(boat.level)) opened.push("the " + boat.name);
        for (const kit of Object.values(gear)) for (const item of kit.levels) if (within(item.level)) opened.push("the " + item.name);
        const net = within(NET_LEVEL), spear = within(HARPOON_LEVEL);
        state.level = level;
        signal("levelup", "Level " + level + (net ? " · You have a fishing net. Scroll to it and click to throw it over small fish" : "") +
          (opened.length ? " · " + opened.slice(0, 3).join(", ") + (opened.length > 3 ? " and more" : "") + " can now be built" : ""),
          { level, net, harpoon: spear, opened, x: state.boat.x, y: state.boat.y });
        syncRod(true);
      }
      return amount;
    }

    function launch(id) {
      state.boatId = id;
      syncHull("fill");
    }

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
      // A second, slower field: warm where it is low, cold where it is high. It decides which kind of shallows these are.
      const clime = noise(x / 1500, y / 1500, seed ^ 99173);
      // Cinderwater: hot spots in the sea floor, a few chunks across. None near home; they open up slowly past 2600
      // and are as common as they get by 3800. A vent field is hot whatever lies round it, so it comes first.
      if (r2 > 2600 * 2600) {
        const heat = noise(x / 1700, y / 1700, seed ^ 77719) * 0.85 + detail * 0.15;
        if (heat > HEAT_EDGE + clamp((3800 - Math.sqrt(r2)) / 1200, 0, 1) * 0.25) return "volcano";
      }
      if (depth < 0.28) return "trench";
      if (clime > 0.69 && r2 > 2300 * 2300) return "ice";
      if (depth < 0.40) return "current";
      // Reedmere: where warm low water gets shallowest. It lies inside Rootwater, and takes the place of chalk shoal
      // where the clime is low, so the way in is always shelf, then roots, then reeds.
      if (depth > 0.72) return clime < 0.38 ? "marsh" : "shoal";
      if (depth > 0.53 && clime < 0.41) return depth > 0.66 && clime < 0.34 ? "marsh" : "mangrove";
      // The Sunken Stair: a fault. It follows one contour of a very slow field, so it is a long winding line a
      // hundred or two units wide that runs on through shelf, reef and kelp alike and never has an end in open water.
      if (r2 > 900 * 900 && Math.abs(noise(x / 2600, y / 2600, seed ^ 31337) - 0.5) < STAIR_HALF + 0.01 * detail) return "canyon";
      if (depth > 0.53) return "kelp";
      return clime > 0.55 && r2 > 900 * 900 ? "reef" : "shelf";
    }
    // How much lives in a stretch of water: a very slow field. About a fifth of the sea is quiet on purpose (a third
    // of the usual life, few wrecks, no ruins) and about a fifth is rich. The first 1200 from home are never quiet.
    function livelyAt(x, y) {
      const lively = clamp(0.3 + (noise(x / 3100, y / 3100, seed ^ 8111) - 0.3) * 2.6, 0.3, 1.35);
      return x * x + y * y < 1200 * 1200 ? Math.max(1, lively) : lively;
    }
    // Pirate waters, 0 to 1: patches a few thousand across, none inside 2600 of home and full strength from 3400.
    function piracyAt(x, y) {
      const far = Math.hypot(x, y);
      return clamp((noise(x / 2300, y / 2300, seed ^ 4242) - 0.66) / 0.08, 0, 1) * clamp((far - 2600) / 800, 0, 1);
    }
    const ecology = (x, y) => {
      const here = ecologyOf(biomeAt(x, y), x, y), lively = livelyAt(x, y);
      return { ...here, lively, density: here.density * GROUPS_PER_SLOT * lively, pirates: piracyAt(x, y) };
    };

    // Where the boat could dock right now: the home mooring, a trader's landing, or a trading junk alongside.
    function dockSpot() {
      if (distance(state.boat, state.port) <= state.port.radius) return { kind: "home", name: state.port.name };
      if (state.islands.some((island) => island.feature === "trader" && distance(state.boat, island) < island.size * 0.36 + 150)) return { kind: "island", name: "Trader's Landing" };
      if (state.creatures.some((item) => item.visible && species[item.species].vessel && distance(state.boat, item) < 200)) return { kind: "ship", name: "Trading Junk" };
      return null;
    }
    function atPort() {
      return Boolean(dockSpot());
    }

    // Small tasks, three at a time. Each names one thing to do and pays when it is done.
    function newQuest() {
      const level = state.level, kinds = ["catch", "catch", "raise"];
      if (level >= NET_LEVEL) kinds.push("net");
      if (level >= 4) kinds.push("sink");
      const kind = kinds[Math.floor(random() * kinds.length)];
      const quest = { id: "q" + Math.floor(random() * 1e9).toString(36), kind, need: 1, have: 0, reward: { crowns: 20 + level * 6, xp: 20 + level * 5 } };
      if (kind === "catch") {
        // Something the rod can hold, that lives no further out than the player has reason to be.
        const pool = Object.keys(fauna).filter((id) => !fauna[id].rare && !heavy(fauna[id]) && fauna[id].requiredRod <= state.equippedRod && (fauna[id].level || 1) <= level + 2 && !state.quests.some((q) => q.species === id));
        quest.species = pool[Math.floor(random() * pool.length)] || "sunbutton";
        quest.need = 2 + Math.floor(random() * 3);
        quest.reward.material = species[quest.species].material || "scale";
        quest.reward.amount = 2 + quest.need;
      } else if (kind === "net") { quest.need = 5 + Math.floor(random() * 6); quest.reward.material = "scale"; quest.reward.amount = 6; }
      else if (kind === "sink") { quest.need = 1 + Math.floor(random() * 3); quest.reward.material = "salvage"; quest.reward.amount = 3 + quest.need; quest.reward.crowns *= 2; }
      else { quest.need = 1 + Math.floor(random() * 2); quest.reward.material = "pearl"; quest.reward.amount = 1; quest.reward.crowns *= 2; }
      return quest;
    }
    function questTick(kind, id, n = 1) {
      state.quests.forEach((quest, slot) => {
        if (quest.kind !== kind || (quest.species && quest.species !== id)) return;
        quest.have = Math.min(quest.need, quest.have + n);
        if (quest.have < quest.need) return;
        quest.done = true;
        state.credits += quest.reward.crowns;
        if (quest.reward.material) state.materials[quest.reward.material] += quest.reward.amount;
        state.quests[slot] = newQuest();
        gainXp(quest.reward.xp);
        signal("quest", "Task done", { x: state.boat.x, y: state.boat.y, quest });
      });
    }

    // Crowns to make the hull whole: 0.30 a point at level 1, 0.05 more each level, never more than 1.50.
    // (It was a twelfth of a crown a point, which was nothing.)
    function getRepairCost() {
      return state.favour > 0 ? 0 : Math.ceil((state.boat.maxHull - state.boat.hull) * Math.min(1.5, 0.25 + 0.05 * state.level));
    }

    // `kin` says how old it is and whom it follows: { age, leader, group, grown } (grown: a school's shared size).
    function entity(id, kind, x, y, angle, salt, kin = null) {
      const phase = hash(Math.round(x), Math.round(y), salt ^ 6293) * TAU;
      const data = species[kind];
      const variation = Math.sin(phase) * 0.032;
      const depth = data.hostile ? 0 : clamp(data.depth + variation, 0, 1);
      const item = {
        id, species: kind, x, y, angle, size: data.boss || data.hostile || data.vessel ? data.size : Math.min(data.size, 420), depth, baseX: x, baseY: y, heading: angle, phase,
        goalX: x, goalY: y, wanderIn: 0, alarm: 0, shown: 0, rs: ((phase * 683565275) >>> 0) || 1,
        temper: temperOf(data),
        // For the renderer: how far it has dug itself into the bottom (0..1), and what it is doing.
        buried: 0, act: "cruise", v: 0, bottom: bottomOf(data),
        // The share of its time it spends up where it can be seen and hooked.
        showing: data.rare ? 0.14 : data.size <= 40 ? 0.42 : 0.24,
        period: 18 + (phase / TAU) * 16 + Math.min(14, data.size * 0.03),
      };
      if (data.hp) item.hp = item.maxHp = data.hp;
      if (data.boss) item.asleep = true;
      // Now and then one is the wrong colour, and bright with it.
      if (!data.boss && !data.hostile && hash(Math.round(x) + 7, Math.round(y) - 3, salt ^ 99173) < 0.04) item.shiny = true;
      // Its level: the danger of the water it was dealt into, a little either way, held inside its species' band.
      if (data.role) {
        const water = biomeAt(x, y), far = Math.hypot(x, y);
        const wobble = (hash(Math.round(x) - 5, Math.round(y) + 9, salt ^ 40213) - 0.5) * 3;
        item.level = clamp(Math.round(dangerAt(water, far) + wobble), data.level, data.levelMax);
        // A mutant: a body and colours of its own (the renderer reads `strain` as a seed), one level up, half as much again in parts.
        const draw = hash(Math.round(x) + 13, Math.round(y) - 11, salt ^ 58111);
        if (!data.legend && !data.vessel && draw < mutantRateAt(water, far)) {
          item.strain = 1 + Math.floor(hash(Math.round(x) - 17, Math.round(y) + 23, salt ^ 7919) * 65535);
          item.level = Math.min(MAX_LEVEL, item.level + 1);
        }
        // Young, grown or the big one: its size beside the species' size, and what that does to its level.
        const age = kin?.age || "adult", [small, large] = AGES[age].size;
        const grown = kin?.grown ?? small + (large - small) * hash(Math.round(x) + 31, Math.round(y) - 37, salt ^ 12011);
        item.age = age;
        item.size = Math.max(6, item.size * grown);
        item.scaleOf = item.size / data.size;
        item.level = clamp(item.level + AGES[age].level, 1, MAX_LEVEL);
        item.habit = data.habit;
        item.group = kin?.group || id;
        item.leader = kin?.leader || null;
      } else item.level = data.level || 1;
      return item;
    }

    function generateChunk(cx, cy) {
      const cells = { schools: [], creatures: [], islands: [], landmarks: [], digs: [] };
      const room = (index, salt) => hash(cx * 93 + index * 113, cy * 77 + index * 357, seed ^ salt);
      for (let i = 0; i < 5; i++) {
        const x = (cx + 0.10 + room(i, 2168) * 0.80) * CHUNK;
        const y = (cy + 0.10 + room(i, 5302) * 0.80) * CHUNK;
        if (x * x + y * y < 690 * 690) continue;
        const biome = biomeAt(x, y);
        const draw = room(i, 4099);
        const heading = room(i, 864) * TAU;
        const id = cx + "/" + cy + "/" + i;
        const beside = (suffix, kind, k) => entity(id + suffix, kind, x + Math.cos(heading + k * 1.3) * (120 + k * 22), y + Math.sin(heading + k * 1.3) * (120 + k * 22), heading, seed);
        if (i === 4 && draw > 0.28 && ["shelf", "kelp", "shoal", "reef", "mangrove", "marsh"].includes(biome)) {
          const size = 62 + room(i, 642) * 180;
          // Some islands are worth landing at: a chest, a trader's landing, a beach of turtles, a raider fort.
          // A fort can only stand in one chunk of every three each way, so no two are ever within 900 of each other
          // (the nearest they can be is 1342), and never within 1100 of home.
          const pick = room(i, 7717);
          const fortChunk = cx % 3 === 0 && cy % 3 === 0 && Math.hypot(x, y) > 1100;
          const feature = size < 96 ? null : pick < 0.14 ? "chest" : pick < 0.18 ? "trader" : pick < 0.36 ? "turtles" : pick < 0.72 && fortChunk ? "fort" : null;
          cells.islands.push({ id, x, y, size, angle: heading, radius: size * 0.33, variant: draw < 0.56 ? 0 : 1, feature });
          if (feature === "fort") {
            const fort = entity(id + "/fort", "fort", x, y, heading, seed);
            fort.size = size * 0.8;
            cells.creatures.push(fort);
          }
        }
      }
      // Pirates. Most of the sea has none: one lone raider to about eighty chunks of open water. Pirate waters are
      // patches far out (`piracyAt`), and there most chunks hold raiders, a captain's cutter, or past 3000 a flagship
      // with its fleet. Nothing hostile is ever dealt within 1100 of home.
      {
        const x = (cx + 0.2 + room(90, 11) * 0.6) * CHUNK, y = (cy + 0.2 + room(91, 17) * 0.6) * CHUNK;
        const far = Math.hypot(x, y), draw = room(92, 13), heading = room(93, 5) * TAU, id = cx + "/" + cy + "/p";
        const open = !SHALLOW_WATER.has(biomeAt(x, y)) && !cells.islands.some((island) => distance(island, { x, y }) < island.size * 0.5 + 160);
        const beside = (suffix, kind, k) => entity(id + suffix, kind, x + Math.cos(heading + k * 1.3) * (120 + k * 22), y + Math.sin(heading + k * 1.3) * (120 + k * 22), heading, seed);
        if (far > 1100 && open) {
          if (piracyAt(x, y) > 0.5) {
            if (draw < 0.08 && far > 3000) {
              cells.creatures.push(entity(id, "flagship", x, y, heading, seed), beside("/c", "corsair", 1));
              for (let k = 2; k < 6; k++) cells.creatures.push(beside("/r" + k, "raider", k));
            } else if (draw < 0.3 && far > 1600) {
              cells.creatures.push(entity(id, "corsair", x, y, heading, seed), beside("/r1", "raider", 1));
            } else if (draw < 0.62) {
              cells.creatures.push(entity(id, "raider", x, y, heading, seed));
              if (draw > 0.5) cells.creatures.push(beside("/r1", "raider", 1));
            }
          } else if (draw < 0.0125) cells.creatures.push(entity(id, "raider", x, y, heading, seed));
        }
      }
      // The Kettle & Shell: exactly one to every block of TRADE_CELL x TRADE_CELL chunks, in a chunk the block's
      // own hash picks, so a floating shop is never more than a block's diagonal away.
      {
        const bx = Math.floor(cx / TRADE_CELL), by = Math.floor(cy / TRADE_CELL);
        const pickX = bx * TRADE_CELL + Math.floor(hash(bx * 31 + 7, by * 17 - 3, seed ^ 60013) * TRADE_CELL);
        const pickY = by * TRADE_CELL + Math.floor(hash(bx * 13 - 5, by * 29 + 11, seed ^ 60017) * TRADE_CELL);
        if (cx === pickX && cy === pickY) {
          let x = (cx + 0.3 + room(52, 3) * 0.4) * CHUNK, y = (cy + 0.3 + room(53, 5) * 0.4) * CHUNK;
          // One dealt on top of home works the water just outside it instead.
          const far = Math.hypot(x, y);
          if (far < 1300) { const a = room(55, 9) * TAU; x = Math.cos(a) * 1500; y = Math.sin(a) * 1500; }
          cells.creatures.push(entity(cx + "/" + cy + "/merchant", "merchant", x, y, room(54, 9) * TAU, seed));
        }
      }
      // Few stretches of trench have something asleep in them: at most one sleeper to a two-by-two block of chunks.
      if ((cx & 1) === 0 && (cy & 1) === 0) {
        for (let k = 0; k < 9; k++) {
          const x = (cx + 0.35 + (k % 3) * 0.65 + (room(30 + k, 77) - 0.5) * 0.3) * CHUNK;
          const y = (cy + 0.35 + Math.floor(k / 3) * 0.65 + (room(30 + k, 78) - 0.5) * 0.3) * CHUNK;
          if (room(45, 13) > 0.3 || Math.hypot(x, y) < 2200 || biomeAt(x, y) !== "trench") continue;
          const kind = ["knotmother", "palechoir", "drowncoil"][Math.floor(room(40, 311) * 3)];
          cells.creatures.push(entity(cx + "/" + cy + "/sleeper", kind, x, y, room(41, 5) * TAU, seed));
          if (room(42, 9) < 0.6) cells.landmarks.push({ id: cx + "/" + cy + "/grave", kind: "bones", x: x + 70, y: y - 40, angle: room(43, 2) * TAU, scale: 1.1 + room(44, 3) * 0.5 });
          break;
        }
      }
      // The rarest water of all: a city of the old world, whole, under the keel.
      if ((cx & 3) === 0 && (cy & 3) === 0 && room(60, 4441) < 0.1) {
        const x = (cx + 1 + room(61, 3) * 2) * CHUNK, y = (cy + 1 + room(62, 5) * 2) * CHUNK;
        if (Math.hypot(x, y) > 4200 && ["trench", "current"].includes(biomeAt(x, y))) {
          const id = cx + "/" + cy + "/city";
          cells.landmarks.push({ id, kind: "metropolis", x, y, angle: room(63, 7) * TAU, scale: 1 });
          { const a = room(63, 7) * TAU; cells.creatures.push(entity(id + "/custodian", "custodian", x + 126 * (Math.cos(a) - Math.sin(a)), y + 126 * (Math.sin(a) + Math.cos(a)), 1, seed)); }
          for (let n = 0; n < 4; n++) cells.creatures.push(entity(id + "/warden" + n, "rustwarden", x + Math.cos(n * 1.7 + 1) * 380, y + Math.sin(n * 1.7 + 1) * 380, n, seed));
        }
      }
      // Lairs: the Pale Gate in any far water, the Watchers in the shallows. One block of sixteen chunks in eight or so.
      if ((cx & 3) === 1 && (cy & 3) === 1) {
        const x = (cx + 1 + room(71, 3) * 2) * CHUNK, y = (cy + 1 + room(72, 5) * 2) * CHUNK, far = Math.hypot(x, y), pick = room(70, 9001), a = room(73, 7) * TAU;
        if (pick < 0.1 && far > 4200) {
          const id = cx + "/" + cy + "/gate";
          cells.landmarks.push({ id, kind: "gate", x, y, angle: a, scale: 1 });
          cells.creatures.push(entity(id + "/boss", "keptone", x + 70 * Math.sin(a), y - 70 * Math.cos(a), a, seed));
        } else if (pick > 0.86 && far > 2400 && ["shelf", "kelp", "shoal", "marsh", "mangrove", "reef"].includes(biomeAt(x, y))) {
          const id = cx + "/" + cy + "/watchers";
          cells.landmarks.push({ id, kind: "watchers", x, y, angle: a, scale: 1 });
          cells.creatures.push(entity(id + "/boss", "hundredth", x, y, a, seed));
        }
      }
      // Things left on the sea floor, and the one-of-a-kind animals that keep to them.
      // (Three chunks in ten, fewer in quiet water; it was four in ten everywhere.)
      const lively = livelyAt((cx + 0.5) * CHUNK, (cy + 0.5) * CHUNK);
      if (room(21, 911) < 0.3 * Math.min(1, lively)) {
        const x = (cx + 0.2 + room(22, 17) * 0.6) * CHUNK;
        const y = (cy + 0.2 + room(22, 29) * 0.6) * CHUNK;
        const clear = !cells.islands.some((island) => distance(island, { x, y }) < island.size * 0.5 + 150);
        if (clear && x * x + y * y > 640 * 640) {
          const biome = biomeAt(x, y);
          const deep = biome === "current" || biome === "trench";
          const kinds = deep ? ["bones", "city", "colossus", "city", "bones"] : biome === "shoal" ? ["arch", "ring", "wreck"] : ["colossus", "arch", "wreck", "ring", "city", "bones"];
          const kind = kinds[Math.floor(room(23, 41) * kinds.length)];
          cells.landmarks.push({ id: cx + "/" + cy + "/mark", kind, x, y, angle: room(24, 5) * TAU, scale: 0.85 + room(25, 6) * 0.5 });
          const haunt = legendIds.filter((legend) => legends[legend].water.includes(biome));
          if (haunt.length && room(26, 73) < 0.35) {
            const legend = haunt[Math.floor(room(27, 19) * haunt.length)];
            cells.creatures.push(entity(cx + "/" + cy + "/legend", legend, x + 40, y + 30, room(28, 3) * TAU, seed));
          }
        }
      }
      // Something worth raising lies under about one chunk in three (it was two in five), fewer in quiet water: a wreck, a buried cache, a relic.
      // The further from home, the better it is and the longer it takes to bring up.
      if (room(50, 3391) < 0.45 * Math.min(1, lively)) {
        const x = (cx + 0.15 + room(51, 71) * 0.7) * CHUNK;
        const y = (cy + 0.15 + room(51, 83) * 0.7) * CHUNK;
        const far = Math.hypot(x, y);
        const clear = !cells.islands.some((island) => distance(island, { x, y }) < island.size * 0.5 + 110) &&
          !ISLANDS.some((island) => distance(island, { x, y }) < island.radius + 110) &&
          !cells.landmarks.some((mark) => distance(mark, { x, y }) < 210);
        if (clear && far > 720) {
          const pick = room(52, 19);
          const deep = ["current", "trench"].includes(biomeAt(x, y));
          const kind = pick < (deep ? 0.55 : 0.36) ? "wreck" : pick < 0.74 ? "cache" : "relic";
          const tier = clamp(1 + Math.floor(far / 3200 + room(53, 7) * 0.8), 1, 4);
          cells.digs.push({ id: cx + "/" + cy + "/dig", kind, tier, x, y, angle: room(54, 5) * TAU, progress: 0, done: false, tell: 0 });
        }
      }
      addFauna(cells, cx, cy, room);
      return cells;
    }

    // What lives in a chunk, dealt from the ecosystem model. The water at the chunk's middle (and how lively that
    // stretch of sea is) says how many groups there are; each group asks `ecologyOf` what lives at its own spot and
    // is dealt whole: a leader and whoever follows it. One chunk in four may hold an apex animal, one at most.
    function addFauna(cells, cx, cy, room) {
      const mx = (cx + 0.5) * CHUNK, my = (cy + 0.5) * CHUNK;
      // Groups are bigger than single animals were, so there are fewer of them; and some water is simply quiet.
      const density = (WATER_DENSITY[biomeAt(mx, my)] ?? 2.4) * GROUPS_PER_SLOT * livelyAt(mx, my);
      const slots = Math.floor(density) + (room(7, 4569) < density % 1 ? 1 : 0);
      const apexHere = room(71, 2203) < 0.25;
      let apex = false;
      for (let slot = 0; slot < slots; slot++) {
        for (let attempt = 0; attempt < 4; attempt++) {
          const index = 80 + slot * 6 + attempt;
          const x = (cx + 0.14 + room(index, 7529) * 0.72) * CHUNK;
          const y = (cy + 0.14 + room(index, 8609) * 0.72) * CHUNK;
          if (x * x + y * y < 520 * 520) continue;
          const clear = !cells.islands.some((island) => distance(island, { x, y }) < island.size * 0.48 + 38) &&
            !cells.schools.some((fish) => distance(fish, { x, y }) < 150) &&
            !cells.creatures.some((fish) => distance(fish, { x, y }) < 170);
          if (!clear) continue;
          const here = ecologyOf(biomeAt(x, y), x, y);
          const allowed = here.species.filter((entry) => entry.role !== "apex" || (apexHere && !apex));
          // (`ecologyOf` has already taken the hunters out of any water with nothing in it for them to eat.)
          // An apex animal has one chunk in four to itself, so there its share is four times what the pyramid says.
          const weigh = (entry) => entry.weight * (entry.role === "apex" ? 4 : 1);
          const total = allowed.reduce((sum, entry) => sum + weigh(entry), 0);
          if (!total) continue;
          let roll = room(index, 5371) * total, pick = allowed[allowed.length - 1];
          for (const entry of allowed) { roll -= weigh(entry); if (roll < 0) { pick = entry; break; } }
          const data = species[pick.id], habit = data.habit;
          const [least, most] = data.groupSize;
          const count = least + Math.floor(room(index, 911) * (most - least + 1));
          const heading = room(index, 1447) * TAU;
          const lead = cx + "/" + cy + "/e" + slot;
          // The one in front: an alpha one group in twelve, one herd in three.
          const alpha = !data.legend && room(index, 2711) < (habit === "herd" ? 1 / 3 : ALPHA_CHANCE);
          const young = habit === "family" ? count - 1 : habit === "herd" ? 1 + Math.floor(room(index, 3301) * 2) : 0;
          const grown = habit === "school" ? 0.85 + room(index, 4703) * 0.3 : undefined;
          const list = data.rare || !PREY.has(data.role) ? cells.creatures : cells.schools;
          for (let k = 0; k < count; k++) {
            // The rest are dealt round the first, a body length or two away, and follow it from then on.
            const a = heading + k * 2.4, r = k ? 30 + data.size * 0.35 + room(index + k, 313) * 34 : 0;
            const kin = { age: k === 0 ? (alpha ? "alpha" : "adult") : k >= count - young ? "baby" : "adult", group: lead, leader: k ? lead : null, grown: k === 0 && alpha ? undefined : grown };
            list.push(entity(k ? lead + "." + k : lead, pick.id, x + Math.cos(a) * r, y + Math.sin(a) * r, heading + (room(index + k, 67) - 0.5), seed, kin));
          }
          if (data.role === "apex") apex = true;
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
      const held = state.reel ? entities.get(state.reel.id) : null;
      state.schools = [...fixedSchools];
      state.creatures = [...fixedCreatures];
      state.islands = [...ISLANDS];
      state.landmarks = [...fixedLandmarks];
      state.digs = [...fixedDigs, ...guests.digs];
      state.schools.push(...guests.schools);
      state.creatures.push(...guests.creatures);
      for (let y = cy - 2; y <= cy + 2; y++) {
        for (let x = cx - 2; x <= cx + 2; x++) {
          const key = x + "," + y;
          if (!chunks.has(key)) chunks.set(key, generateChunk(x, y));
          const cells = chunks.get(key);
          state.schools.push(...cells.schools);
          state.creatures.push(...cells.creatures);
          state.islands.push(...cells.islands);
          state.landmarks.push(...cells.landmarks);
          state.digs.push(...cells.digs);
        }
      }
      for (const dig of state.digs) {
        if (marks.has("dig:" + dig.id)) { dig.done = true; dig.progress = 1; }
        if (charted.has(dig.id)) dig.marked = dig.found = true;
      }
      if (chunks.size > 190) {
        for (const key of chunks.keys()) {
          const [x, y] = key.split(",").map(Number);
          if (Math.abs(x - cx) > 6 || Math.abs(y - cy) > 6) chunks.delete(key);
        }
      }
      entities.clear();
      for (const item of [...state.schools, ...state.creatures]) {
        // Anything whose patch was dealt onto rock is put in the water beside it, once, while it is still far out of view.
        if (!item.placed && species[item.species].speed !== 0) {
          item.placed = true;
          for (const island of state.islands) {
            const dx = item.baseX - island.x, dy = item.baseY - island.y, d = Math.hypot(dx, dy) || 1, clear = island.radius + 60;
            if (d >= clear) continue;
            item.x = item.goalX = item.baseX = island.x + dx / d * clear;
            item.y = item.goalY = item.baseY = island.y + dy / d * clear;
          }
        }
        item.visible = visible(item);
        item.spent = marks.has(item.id);
        entities.set(item.id, item);
      }
      // A fish on the line goes where the boat drags it, even out of the water it was dealt into.
      if (held && !entities.has(held.id)) { state.creatures.push(held); entities.set(held.id, held); }
    }

    function chance(item) {
      item.rs = (Math.imul(item.rs, 1664525) + 1013904223) >>> 0;
      return item.rs / 4294967296;
    }

    // Nothing in the water ever jumps: a body moves by its speed and turns by a bounded rate, and that is all.
    // Rock in the way bends its course along the shore; it slides past instead of stopping to spin.
    function advance(item, aim, speed, dt, agility) {
      const look = 34 + speed * 0.5;
      let beside = false;
      for (const island of state.islands) {
        const clear = island.radius + 26;
        const dx = item.x - island.x, dy = item.y - island.y, d = Math.hypot(dx, dy) || 1;
        if (d > clear + look) continue;
        const out = Math.atan2(dy, dx);
        if (Math.cos(aim - out) > 0.25 && d > clear) continue;
        // It keeps to the side it first chose, so it does not dither in front of the rock.
        if (item.dodgeAt !== island.id) { item.dodge = Math.sin(aim - out) >= 0 ? 1 : -1; item.dodgeAt = island.id; }
        aim = out + item.dodge * (Math.PI / 2) * (1 - clamp((clear - d) / 24, 0, 1) * 0.85);
        beside = true;
        break;
      }
      if (!beside) item.dodgeAt = null;
      turn(item, aim, dt, agility, (1.3 + agility * 0.9) * (item.size > 300 ? 0.5 : 1));
      let stepX = Math.cos(item.angle) * speed * dt, stepY = Math.sin(item.angle) * speed * dt;
      for (const island of state.islands) {
        const clear = island.radius + 26;
        const dx = item.x - island.x, dy = item.y - island.y, d = Math.hypot(dx, dy) || 1;
        const next = Math.hypot(dx + stepX, dy + stepY);
        if (next >= clear || next >= d) continue;
        // Take out the part of the step that goes into the rock. What is left runs along it.
        const inward = (stepX * dx + stepY * dy) / d;
        stepX -= dx / d * inward;
        stepY -= dy / d * inward;
      }
      item.x += stepX;
      item.y += stepY;
    }

    // Speed is eased as well, so a start, a stop or a dart is a change of pace and never a skip.
    function swim(item, aim, pace, dt, agility, snap = 4) {
      item.v += (pace - item.v) * (1 - Math.exp(-dt * snap));
      advance(item, aim, item.v, dt, agility);
    }

    // Something frightened it: a hull coming fast, or shot landing close. Bottom animals dig in; the rest run.
    function scare(item, seconds) {
      if (item.bottom) {
        if ((item.hide ?? 0) < 1) item.hide = 3 + chance(item) * 3;
      } else if (item.temper !== "calm") {
        if (item.alarm <= 0) item.dart = 0;
        item.alarm = Math.max(item.alarm, seconds);
      }
    }

    // Life wanders its own patch of water. It notices a hull bearing down on it.
    function moveEntity(item, dt) {
      const data = species[item.species];
      if (data.vessel) {
        const a = state.time * 0.02 + item.phase, near = distance(item, state.boat) < 260;
        swim(item, Math.atan2(item.baseY + Math.sin(a) * 280 - item.y, item.baseX + Math.cos(a) * 280 - item.x), near ? 0 : data.speed, dt, 0.5, 1.2);
        return;
      }
      if (data.hostile) return prowl(item, data, dt);
      if (data.boss) return lurk(item, data, dt);
      const profile = swimProfiles[data.motion];
      const cruise = 14 + (profile?.pace ?? (data.size > 200 ? 0.19 : 0.34)) * 62;
      const boat = state.boat;
      const hooked = state.line?.targetId === item.id;
      if (!hooked && state.wrecked <= 0 && Math.hypot(boat.vx, boat.vy) > 58) {
        const wary = (item.bottom ? 120 : item.temper === "elusive" ? 190 : 105) * (1 - Math.min(1, rig().quiet + perks().quiet) * 0.7);
        if (distance(item, boat) < wary) scare(item, item.temper === "elusive" ? 3.2 : 1.4);
      }
      // An alpha whose young has been hooked comes for the hull, once.
      if (item.ram) {
        item.act = "charge";
        item.hide = item.nap = 0;
        swim(item, Math.atan2(boat.y - item.y, boat.x - item.x), Math.min(300, 170 + item.size * 0.4), dt, 4.5, 6);
        if (distance(item, boat) < 30 + item.size * 0.25 && state.wrecked <= 0) {
          item.ram = false;
          item.rammed = true;
          item.alarm = 2.5;
          damage(clamp(Math.round(6 + item.level * 0.5), 8, 24), item, "The " + data.name + " rammed the hull for its young", "ram");
        } else if (state.time > item.ramUntil) item.ram = false;
        return;
      }
      // One that follows keeps a place of its own beside its leader, takes fright when the leader does, and is on
      // its own (and frightened) once the leader is gone.
      let leader = item.leader ? entities.get(item.leader) : null;
      if (item.leader && (!leader || !leader.visible)) { item.leader = leader = null; item.alarm = Math.max(item.alarm, 3); }
      if (leader && !hooked) {
        if (leader.alarm > 0 || leader.ram) item.alarm = Math.max(item.alarm, leader.alarm, leader.ram ? 1 : 0);
        const reach = 24 + leader.size * 0.3 + ((item.phase * 7) % 1) * 36;
        item.baseX = leader.x + Math.cos(item.phase) * reach;
        item.baseY = leader.y + Math.sin(item.phase) * reach;
        // It rests when its leader rests and not otherwise, and gets up if it has been left behind.
        if (Math.hypot(item.baseX - item.x, item.baseY - item.y) > 70) item.nap = 0;
        else if (item.bottom && leader.nap > 0) item.nap = Math.max(item.nap ?? 0, leader.nap);
      }
      item.alarm = Math.max(0, item.alarm - dt);
      item.hide = Math.max(0, (item.hide ?? 0) - dt);
      item.nap = Math.max(0, (item.nap ?? 0) - dt);
      let dug = 0;
      if (hooked) {
        item.hide = item.nap = 0;
        item.act = "flee";
        const reel = state.reel?.id === item.id ? state.reel : null;
        if (reel) {
          // On the line it runs the way it is pulling, slower as it tires. `maintainReel` holds it to the line's length.
          const run = (40 + cruise * 0.6 + Math.min(40, reel.gap * 4)) * (0.45 + 0.55 * reel.stamina) * Math.min(1, 0.3 + reel.elapsed);
          swim(item, Math.atan2(reel.pull[1], reel.pull[0]), run, dt, 6, 8);
        } else swim(item, item.angle + Math.sin(state.time * 3 + item.phase) * 0.7, cruise * 0.3, dt, 2);
      } else if (item.hide > 0 || (item.nap > 0 && item.alarm <= 0 && !item.leaving)) {
        // Down on the bottom and still: under the sand until whatever it was has gone by, or simply resting there.
        item.act = item.hide > 0 ? "hide" : "rest";
        dug = 1;
        swim(item, item.angle, 0, dt, 1, 7);
        item.wanderIn = 0;
      } else if (item.alarm > 0 || item.leaving) {
        item.act = "flee";
        const away = Math.atan2(item.y - boat.y, item.x - boat.x) + Math.sin(state.time * 1.7 + item.phase) * 0.5;
        if (item.temper === "elusive" || item.leaving) {
          swim(item, away, Math.max(168, cruise * 3), dt, 4.6, 5);
        } else {
          // Burst and coast: a few hard tail beats, a glide on what they gave, and another kick while it is still afraid.
          item.dart = (item.dart ?? 0) - dt;
          if (item.dart <= 0) item.dart = item.dartLen = 0.65 + chance(item) * 0.5;
          const kick = item.dart > item.dartLen - 0.2;
          swim(item, away, kick ? cruise * 3.4 + 60 : cruise * 0.8, dt, kick ? 4.6 : 1.2, kick ? 16 : 2.4);
        }
        item.baseX += (item.x - item.baseX) * (1 - Math.exp(-dt * 0.5));
        item.baseY += (item.y - item.baseY) * (1 - Math.exp(-dt * 0.5));
        item.wanderIn = 0;
      } else {
        item.act = "cruise";
        item.wanderIn -= dt;
        if (item.wanderIn <= 0 || Math.hypot(item.goalX - item.x, item.goalY - item.y) < 22) {
          const tether = leader ? 30 : data.size > 300 ? 330 : data.rare ? 250 : 140;
          const angle = chance(item) * TAU, reach = Math.sqrt(chance(item)) * tether;
          item.goalX = item.baseX + Math.cos(angle) * reach;
          item.goalY = item.baseY + Math.sin(angle) * reach;
          item.wanderIn = 4 + chance(item) * 7;
          // Bottom animals stop now and then and let the sand settle over them.
          if (item.bottom && !leader && item.buried <= 0 && chance(item) < 0.28) item.nap = 4 + chance(item) * 6;
        }
        // Crabs go in short runs and stop; everything else eases along. Nothing swims while it is still half in the sand.
        const glide = data.motion === "crab" ? (Math.sin(state.time * 1.7 + item.phase) > 0.2 ? 1.5 : 0) : 0.5 + 0.5 * Math.sin(state.time * 0.6 + item.phase) ** 2;
        // One on passage does not wander: its patch moves and it goes with it.
        if (item.route) {
          item.baseX += item.route.dx * item.route.speed * dt;
          item.baseY += item.route.dy * item.route.speed * dt;
          item.goalX = item.baseX + item.route.dx * 60;
          item.goalY = item.baseY + item.route.dy * 60;
          swim(item, Math.atan2(item.goalY - item.y, item.goalX - item.x), item.route.speed * (Math.hypot(item.baseX - item.x, item.baseY - item.y) > 50 ? 1.5 : 1), dt, 1.6);
          item.buried = 0;
          return;
        }
        // A follower that has fallen behind stops wandering and makes straight for its place, faster.
        const behind = leader && Math.hypot(item.baseX - item.x, item.baseY - item.y) > 60;
        if (behind) { item.goalX = item.baseX; item.goalY = item.baseY; item.nap = 0; }
        swim(item, Math.atan2(item.goalY - item.y, item.goalX - item.x), behind ? Math.max(cruise * 1.9, (leader.v || 0) * 1.5) : cruise * glide * (1 - item.buried), dt, 0.8 + (profile?.turn ?? 0.15) * 4);
      }
      item.buried = clamp(item.buried + clamp(dug - item.buried, -dt / 0.8, dt / 0.8), 0, 1);
    }

    function steer(item, x, y, speed, dt) {
      if (Math.hypot(x - item.x, y - item.y) < 10) return;
      swim(item, Math.atan2(y - item.y, x - item.x), speed, dt, 2.2, 3);
    }
    // Raiders ram. Boats with guns hold off, circle and shell the water where the hull is heading.
    function prowl(item, data, dt) {
      const boat = state.boat;
      const dx = boat.x - item.x, dy = boat.y - item.y, range = Math.hypot(dx, dy) || 1;
      const safe = atPort() || state.wrecked > 0;
      const sight = data.sight * (1 - perks().stealth);
      if (!safe && range < sight) item.alert = true;
      if (safe || range > sight * 1.7) item.alert = false;
      if (!data.speed) {
        // A fort stays where it was built and simply shoots.
        if (item.alert && state.time > (item.attackAt ?? state.time + 1.2)) {
          item.attackAt = state.time + data.reload;
          const flight = 1.25 + range / 620;
          for (let k = 0; k < data.guns; k++) lob({ kind: "shell", fromX: item.x, fromY: item.y, x: boat.x + boat.vx * flight * 0.8 + (k - 0.5) * 60, y: boat.y + boat.vy * flight * 0.8 - (k - 0.5) * 40,
            life: flight + k * 0.2, radius: 36, damage: data.harm, enemy: true, species: item.species });
          signal("volley", "", { x: item.x, y: item.y, species: item.species });
        } else if (item.attackAt === undefined) item.attackAt = state.time + 1.2;
        return;
      }
      if (!item.alert) {
        const a = state.time * 0.12 + item.phase;
        steer(item, item.baseX + Math.cos(a) * 90, item.baseY + Math.sin(a) * 90, data.speed * 0.4, dt);
        return;
      }
      if (!data.guns) {
        if (state.time < (item.veer ?? 0)) steer(item, item.x - dx, item.y - dy, data.speed, dt);
        else steer(item, boat.x, boat.y, data.speed, dt);
        if (range < 62 && state.time > (item.attackAt ?? 0)) {
          item.attackAt = state.time + 3;
          item.veer = state.time + 1.7;
          damage(RAM_HARM, item, "A raider rammed the hull", "ram");
        }
        return;
      }
      const side = item.phase > Math.PI ? 1 : -1;
      steer(item, boat.x - dx / range * data.reach - dy / range * side * 130, boat.y - dy / range * data.reach + dx / range * side * 130, data.speed, dt);
      if (range < data.reach * 1.7 && state.time > (item.attackAt ?? state.time + 1.2)) {
        item.attackAt = state.time + data.reload;
        const flight = 1.25 + range / 620;
        for (let k = 0; k < data.guns; k++) {
          const off = (k - (data.guns - 1) / 2) * 62;
          lob({ kind: "shell", fromX: item.x, fromY: item.y, x: boat.x + boat.vx * flight * 0.8 - dy / range * off, y: boat.y + boat.vy * flight * 0.8 + dx / range * off,
            life: flight + k * 0.16, radius: 36, damage: data.harm, enemy: true, species: item.species });
        }
        signal("volley", "", { x: item.x, y: item.y, species: item.species });
      } else if (item.attackAt === undefined) item.attackAt = state.time + 1.2;
    }

    // A sleeper lies still on the floor until a hook wakes it. Awake, it keeps under the boat and strikes up through the water.
    function lurk(item, data, dt) {
      if (item.asleep) {
        // Eased, so one that has just gone back to sleep turns to its resting place instead of snapping to it.
        turn(item, item.heading + Math.sin(state.time * 0.07 + item.phase) * 0.25, dt, 1.2, 0.6);
        item.v = 0;
        // Watching, it drifts in under the hull.
        if (item.stalking && distance(item, state.boat) > 60) steer(item, state.boat.x, state.boat.y, data.pace * 0.35, dt);
        return;
      }
      const boat = state.boat, range = distance(item, boat);
      if (range > 90) steer(item, boat.x, boat.y, data.pace * (item.hp < item.maxHp / 2 ? 1.3 : 1), dt);
      if (state.time < item.strikeAt) return;
      const plan = data.strike, angry = item.hp < item.maxHp / 2;
      item.strikeAt = state.time + plan.every * (angry ? 0.72 : 1);
      for (let k = 0; k < plan.count + (angry ? 1 : 0); k++) {
        const a = chance(item) * TAU, r = k === 0 ? 0 : 60 + chance(item) * 110;
        lob({ kind: "limb", fromX: item.x, fromY: item.y, x: boat.x + boat.vx * plan.warn * (k === 0 ? 0.85 : 0.4) + Math.cos(a) * r, y: boat.y + boat.vy * plan.warn * (k === 0 ? 0.85 : 0.4) + Math.sin(a) * r,
          life: plan.warn + k * 0.22, radius: plan.radius, damage: state.gear.keel ? plan.harm : plan.harm * 1.4, enemy: true, species: item.species });
      }
    }

    function lob(shot) {
      state.shots.push({ id: ++shotId, age: 0, ...shot });
    }

    function maintainShots(dt) {
      // A hit can empty or replace the list (a wreck, a boss going down), so this walks a copy.
      for (const shot of [...state.shots]) {
        if (!state.shots.includes(shot)) continue;
        shot.age += dt;
        if (shot.flat ? !flyShot(shot, dt) : shot.age < shot.life) continue;
        const at = state.shots.indexOf(shot);
        if (at >= 0) state.shots.splice(at, 1);
        if (shot.flat) continue;
        const struck = distance(shot, state.boat) < shot.radius;
        signal("splash", "", { x: shot.x, y: shot.y, kind: shot.kind, struck, species: shot.species });
        if (struck) damage(shot.damage, shot, shot.kind === "limb" ? "Something struck the hull from below" : "A shell hit the hull");
      }
    }

    // The ship's own shot: flat, fast and straight. Each step is tested as a segment against every enemy's body,
    // so however fast it goes it cannot pass through one between two frames. Returns true when it is spent.
    function flyShot(shot, dt) {
      if (shot.age <= 0) return false;
      let step = Math.min(shot.speed * Math.min(dt, shot.age), shot.range - shot.gone);
      while (step > 0) {
        let first = null, reach = step;
        for (const item of entities.values()) {
          const data = species[item.species];
          if (!item.visible || !(data.hostile || (data.boss && !item.asleep)) || shot.hit?.includes(item.id)) continue;
          const body = item.size * (data.boss ? 0.34 : 0.3) + 12;
          const ox = item.x - shot.x, oy = item.y - shot.y;
          const along = ox * shot.dx + oy * shot.dy;
          const aside = ox * ox + oy * oy - along * along;
          if (aside > body * body) continue;
          const half = Math.sqrt(body * body - aside);
          if (along + half < 0 || along - half > reach) continue;
          first = item;
          reach = Math.max(0, along - half);
        }
        shot.x += shot.dx * reach;
        shot.y += shot.dy * reach;
        shot.gone += reach;
        step -= reach;
        if (!first) break;
        wound(first, species[first.species], shot.damage);
        if (!shot.pierce) { burst(shot, first); return true; }
        (shot.hit ||= []).push(first.id);
        signal("splash", "", { x: shot.x, y: shot.y, kind: "ball", struck: true, through: true, blast: shot.radius * 0.5 });
      }
      if (shot.gone < shot.range - 0.01) return false;
      burst(shot, null);
      return true;
    }

    // Where the shot ends it bursts. The blast is weaker than the ball (half, never less than one), and it frightens
    // whatever is living nearby.
    function burst(shot, direct) {
      let struck = Boolean(direct);
      for (const item of [...entities.values()]) {
        const data = species[item.species];
        if (!item.visible || item === direct) continue;
        const range = distance(shot, item);
        if (!data.hostile && !data.boss) {
          if (range < 220) scare(item, 2.4);
          continue;
        }
        if ((data.boss && item.asleep) || shot.hit?.includes(item.id)) continue;
        if (range > shot.radius + item.size * (data.boss ? 0.34 : 0.3)) continue;
        struck = true;
        wound(item, data, Math.max(1, Math.ceil(shot.damage / 2)));
      }
      signal("splash", "", { x: shot.x, y: shot.y, kind: "ball", struck, blast: shot.radius });
    }
    function giveTrophy(id) {
      state.trophies[id] = (state.trophies[id] || 0) + 1;
      return id;
    }
    function wound(item, data, amount) {
      item.hp = Math.max(0, item.hp - amount);
      item.alert = true;
      item.hurtAt = state.time;
      if (item.hp > 0) return signal("hit", "", { x: item.x, y: item.y, species: item.species });
      mark(item);
      state.sunk++;
      questTick("sink");
      // The raiders that were after the trading junk: when the last is sunk the junk pays its debt.
      const rescue = state.event?.kind === "merchantInTrouble" && state.event.foes.includes(item.id) ? state.event : null;
      if (rescue && --rescue.left <= 0) {
        const crowns = 60 + state.level * 10;
        state.credits += crowns;
        state.materials.pearl += 1;
        state.favour++;
        endEvent("The Kettle & Shell is safe ? +" + crowns + " crowns ? +1 pearl ? your next repair is free", { crowns, gained: [["pearl", 1]], favour: 1 });
      }
      gainXp(data.boss ? 300 : item.species === "flagship" ? 150 : data.bar ? 50 : 15);
      if (data.boss) {
        state.inventory[item.species]++;
        state.seen[item.species] = state.known[item.species] = true;
        state.materials.pearl += 3;
        state.materials.plate += 4;
        state.shots = state.shots.filter((shot) => shot.kind !== "limb");
        const trophy = giveTrophy(item.species);
        return signal("slain", "The " + data.name + " sinks, and the water goes quiet · +3 pearls · +4 plates · a trophy", { x: item.x, y: item.y, species: item.species, trophy, size: item.size });
      }
      const loot = data.loot;
      const parts = [];
      for (const [id, n] of Object.entries(loot)) {
        if (id === "credits") { state.credits += n; parts.push("+" + n + " crowns"); }
        else { state.materials[id] += n; parts.push("+" + n + " " + materials[id].name.toLowerCase()); }
      }
      const prize = TROPHY_OF_WRECK[item.species] ? giveTrophy(TROPHY_OF_WRECK[item.species]) : undefined;
      if (prize) parts.push("a trophy");
      signal("sunk", data.name + " sunk · " + parts.join(" · "), { x: item.x, y: item.y, species: item.species, size: item.size, trophy: prize });
    }

    // `auto` is the gun that loads itself: it goes on firing while both hands are on the rod.
    function fire(x, y, auto = false) {
      if (state.reel && !auto) return false;
      if (state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y) || state.time < fireAt) return false;
      const stats = weapon[state.gear.cannon - 1];
      const boat = state.boat;
      let dx = x - boat.x, dy = y - boat.y;
      const range = Math.hypot(dx, dy);
      if (range < 1) { dx = Math.cos(boat.angle); dy = Math.sin(boat.angle); } else { dx /= range; dy /= range; }
      fireAt = state.time + stats.reload;
      // The shot does not stop at the cursor: it carries on to the end of the gun's range unless something is in the way.
      const fromX = boat.x + dx * 16, fromY = boat.y + dy * 16;
      const guns = rig().guns;
      for (let k = 0; k < guns; k++) {
        // A broadside is a tight row of parallel shots, each a blink after the last.
        const off = (k - (guns - 1) / 2) * 11;
        const sx = fromX - dy * off, sy = fromY + dx * off;
        lob({ kind: "ball", flat: true, enemy: false, fromX: sx, fromY: sy, x: sx, y: sy, dx, dy, speed: stats.speed, range: stats.range, gone: 0,
          radius: stats.blast, damage: Math.round((stats.damage + rig().power) * (1 + perks().damage) * 100) / 100, pierce: Boolean(stats.pierce), life: stats.range / stats.speed, age: -k * 0.03 });
      }
      signal("fire", "", { x: fromX, y: fromY, toX: fromX + dx * stats.range, toY: fromY + dy * stats.range, angle: Math.atan2(dy, dx), guns, tier: state.gear.cannon });
      return true;
    }

    function maintainWeapon() {
      const stats = weapon[state.gear.cannon - 1];
      state.reload = clamp(1 - (fireAt - state.time) / stats.reload, 0, 1);
      state.harpoonReady = clamp(1 - (harpoonAt - state.time) / HARPOON_COOLDOWN, 0, 1);
      state.netReady = clamp(1 - (netAt - state.time) / NET_COOLDOWN, 0, 1);
      if (!stats.auto || state.time < fireAt || state.wrecked > 0) return;
      let best = null, nearest = stats.range;
      for (const item of state.creatures) {
        const data = species[item.species];
        if (!item.visible || !(data.hostile ? item.alert : data.boss && !item.asleep)) continue;
        const range = distance(item, state.boat);
        if (range < nearest) { best = item; nearest = range; }
      }
      // It aims where the target will be when the shot gets there.
      if (best) {
        const lead = nearest / stats.speed * (best.v || 0);
        fire(best.x + Math.cos(best.angle) * lead, best.y + Math.sin(best.angle) * lead, true);
      }
    }
    function visible(item) {
      return !!item && !marks.has(item.id) && !marks.has("legend:" + item.species) && state.time >= (item.starts ?? 0);
    }

    function surface(item, data, dt) {
      let goal;
      if (data.hostile || data.vessel) goal = 1;
      // Asleep it is a shadow. Now and then it lifts toward the light for a moment; watched, it comes up to look back.
      else if (data.boss) goal = !item.asleep ? 1 : item.stalking ? 0.6 : Math.max(0.05 + (item.watch || 0) * 0.3, (state.time / 34 + item.phase) % 1 > 0.88 ? 0.34 : 0);
      else if (state.line?.targetId === item.id || state.reel?.id === item.id || item.ram) goal = 1;
      else if (item.leaving || item.hide > 0 || item.nap > 0) goal = 0;
      else if (item.alarm > 0 && item.temper === "elusive") goal = 0;
      else {
        // A storm brings the rare ones up, and a bloom brings everything up to feed.
        const ev = state.event;
        const showing = ev?.kind === "bloom" && distance(item, ev) < ev.radius ? Math.max(item.showing, 0.6) : data.rare && state.storm > 0.5 ? Math.max(item.showing, 0.55) : item.showing;
        goal = (state.time / item.period + item.phase) % 1 > 1 - showing ? 1 : 0;
      }
      // It goes under and keeps swimming, so it comes up next wherever that took it. It is never moved there.
      item.shown += (goal - item.shown) * (1 - Math.exp(-dt * (goal > item.shown ? 1.5 : 1.0)));
    }

    // Up where a hook can reach it, and not dug into the bottom.
    function catchable(item) {
      if (species[item.species].vessel) return false;
      if (species[item.species].machine) return false;
      return species[item.species].boss ? true : item.shown > 0.3 && item.buried < 0.5;
    }

    function maintainEncounters(dt) {
      for (const item of entities.values()) {
        item.visible = visible(item);
        item.spent = marks.has(item.id);
        if (!item.visible) continue;
        const data = species[item.species];
        const fromX = item.x, fromY = item.y;
        moveEntity(item, dt);
        // A last guard against any jump: nothing here covers more than this in one step.
        const moved = Math.hypot(item.x - fromX, item.y - fromY), most = 420 * dt + 0.01;
        if (moved > most) {
          item.x = fromX + (item.x - fromX) / moved * most;
          item.y = fromY + (item.y - fromY) / moved * most;
        }
        surface(item, data, dt);
        const range = distance(item, state.boat);
        if (data.rare && item.species !== "cairnback") {
          if (range < 285 && !rareClock.has(item.id)) rareClock.set(item.id, state.time + 75);
          if (state.time >= (rareClock.get(item.id) ?? Infinity) && state.line?.targetId !== item.id) {
            // Its time is up: it turns away and dives, and is gone only once it is out of sight.
            if (!item.leaving) {
              item.leaving = true;
              if (range < 425) signal("escape", "The rare shape slipped below", { x: item.x, y: item.y, species: item.species });
            }
            if (item.shown < 0.05) { mark(item); continue; }
          }
        }
        if (data.boss && item.asleep && range < 250 && state.time - stillHint > 45 && state.wrecked <= 0) {
          stillHint = state.time;
          signal("omen", "The water here is too still.", { x: item.x, y: item.y, species: item.species });
        }
        if (range > 425 || (data.boss && item.asleep) || item.shown < 0.25) continue;
        const firstSight = !state.seen[item.species];
        state.seen[item.species] = true;
        if (state.gear.sounder && !state.known[item.species]) identify(item.species, item);
        if (data.rare && firstSight && item.species !== "cairnback" && !state.gear.sounder) {
          signal("discovery", "Rare movement under the surface", { x: item.x, y: item.y, species: item.species });
        }
      }
      maintainBoss(dt);
      state.dockAt = dockSpot();
      maintainFlotsam();
      maintainSightings();
      const city = state.landmarks.find((mark) => mark.kind === "metropolis" && distance(mark, state.boat) < 820);
      if (city && !marks.has("seen:" + city.id)) {
        marks.add("seen:" + city.id);
        signal("notice", "Streets. Rooftops. There was a world here before the water.", { x: state.boat.x, y: state.boat.y });
      }
      while (state.quests.length < 3) state.quests.push(newQuest());
    }
    function mark(item) {
      if (!item) return;
      marks.add(item.id);
      rareClock.delete(item.id);
      item.visible = false;
      item.spent = true;
    }

    // `cap` is the most it may turn in a second (radians), so a heading can never flip in one step.
    function turn(body, angle, dt, speed, cap = Infinity) {
      let delta = (angle - (body.angle % TAU) + Math.PI * 3) % TAU - Math.PI;
      if (delta < -Math.PI) delta += TAU;
      body.angle += clamp(delta * (1 - Math.exp(-dt * speed)), -cap * dt, cap * dt);
    }

    // The fight on the boss bar: a woken sleeper, or the nearest raider captain that has seen the boat.
    function maintainBoss(dt) {
      let foe = null, nearest = Infinity, dread = state.sinking ? 0.7 : 0, stage = "fight";
      for (const item of state.creatures) {
        const data = species[item.species];
        if (!item.visible) continue;
        const range = distance(item, state.boat);
        if (data.boss && item.asleep) {
          // It knows the boat is there before the boat knows it. The water turns as you come near. Linger over it and it
          // rises to look; keep lingering and it attacks. Sail off while it is only looking and it lets you go.
          if (state.wrecked > 0) { item.stalking = false; item.watch = 0; continue; }
          dread = Math.max(dread, clamp(1 - (range - 160) / 440, 0, 1) * 0.5);
          item.watch = clamp((item.watch || 0) + (range < 300 ? dt / 2.4 : -dt / 3), 0, 1);
          if (item.watch >= 1 && !item.stalking) {
            item.stalking = true;
            item.escape = 1;
            state.seen[item.species] = true;
            signal("omen", "Something below has seen you. Get away while it is only looking.", { x: item.x, y: item.y, species: item.species });
          }
          if (!item.stalking) continue;
          if (range > 440) {
            item.stalking = false;
            item.watch = 0;
            signal("notice", "It lets you go", { x: item.x, y: item.y });
            continue;
          }
          item.escape -= dt / 8;
          dread = Math.max(dread, 0.6 + (1 - item.escape) * 0.3);
          if (item.escape <= 0) provoke(item);
          else { foe = item; nearest = -1; stage = "stalk"; }
          continue;
        }
        if (data.boss) {
          if (range > 760 || state.wrecked > 0) {
            item.asleep = true;
            item.stalking = false;
            item.watch = 0;
            item.hp = item.maxHp;
            state.shots = state.shots.filter((shot) => shot.kind !== "limb");
            if (state.wrecked <= 0) signal("notice", "The " + data.name + " sinks back into the dark", { x: item.x, y: item.y });
            continue;
          }
          foe = item;
          nearest = -1;
          stage = "fight";
          dread = 1;
        } else if (data.bar && item.alert && range < nearest) {
          foe = item;
          nearest = range;
          dread = Math.max(dread, 0.4);
        }
      }
      state.dread += (dread - state.dread) * (1 - Math.exp(-dt * (dread > state.dread ? 0.9 : 0.5)));
      const data = foe && species[foe.species];
      state.boss = foe && { id: foe.id, species: foe.species, name: data.name, level: data.level || 1, stage, escape: stage === "stalk" ? clamp(foe.escape, 0, 1) : 0,
        health: foe.hp, maxHealth: foe.maxHp, active: stage === "fight", phase: "awake" };
    }

    function provoke(item) {
      const data = species[item.species];
      item.asleep = false;
      item.stalking = false;
      item.watch = 0;
      item.hp = item.maxHp;
      item.strikeAt = state.time + 2.6;
      state.seen[item.species] = true;
      signal("boss", "The hook has caught on something alive. The " + data.name + " is coming up.", { x: item.x, y: item.y, species: item.species });
      return true;
    }

    // `kind` is "ram" or "storm" for the blows a whale companion breaks; the hat turns a share of everything.
    function damage(amount, source, message, kind) {
      if (state.wrecked > 0) return;
      const p = perks(), kept = (1 - Math.min(0.6, p.armor)) * (kind === "ram" || kind === "storm" ? 1 - Math.min(0.6, p.guard) : 1);
      if (kept < 1) amount = Math.max(1, Math.round(amount * kept));
      state.boat.hull = Math.max(0, state.boat.hull - amount);
      signal("damage", message, { x: state.boat.x, y: state.boat.y, amount, species: source?.species });
      if (state.boat.hull > 0) return;
      if (state.line) endLine("The line went slack", "wrecked");
      const boat = state.boat;
      boat.vx = 0;
      boat.vy = 0;
      state.shots.length = 0;
      state.boss = null;
      state.blocked = null;
      state.drift.x = state.drift.y = 0;
      state.wrecked = 4.4;
      state.sinking = true;
      signal("wreck", "The boat is going down", { x: boat.x, y: boat.y });
    }

    // After a wreck the sea puts the boat down somewhere else, whole. Nothing is taken.
    function washUp() {
      const boat = state.boat;
      const from = { x: boat.x, y: boat.y };
      for (let attempt = 0; attempt < 24; attempt++) {
        const angle = random() * TAU, reach = 800 + random() * 1500;
        const x = from.x + Math.cos(angle) * reach, y = from.y + Math.sin(angle) * reach;
        const need = biomes[biomeAt(x, y)].gear;
        if (attempt < 20 && need === "never") continue;
        boat.x = x;
        boat.y = y;
        currentChunk = "";
        refreshNeighborhood();
        const crowded = state.islands.some((island) => distance(island, boat) < island.size * 0.5 + 90) ||
          state.creatures.some((item) => item.visible && (species[item.species].hostile || species[item.species].boss) && distance(item, boat) < 520);
        if (!crowded || attempt === 23) break;
      }
      boat.angle = random() * TAU;
      // The first few levels the sea gives everything back. After that it keeps something: the hull comes back half
      // mended, and a tenth of the purse (200 crowns at most) is gone with the wreck.
      const lost = state.level >= 4 ? Math.min(200, Math.floor(state.credits * 0.1)) : 0;
      state.credits -= lost;
      boat.hull = state.level >= 4 ? Math.ceil(boat.maxHull * 0.5) : boat.maxHull;
      openWater.x = boat.x;
      openWater.y = boat.y;
      state.sinking = false;
      state.net = null;
      towFresh = true;
      state.biome = biomeAt(boat.x, boat.y);
      signal("adrift", state.level >= 4 ? "You wake adrift in water you do not know. The hull is half mended" + (lost ? ", and " + lost + " crowns went down with the wreck." : ".") : "You wake adrift in water you do not know. The hull is whole again.", { x: boat.x, y: boat.y, lost });
    }

    // The most the boat can make just now (it is slower with a line out). The tug of war measures hauling against it.
    let fightSpeed = 100;
    function updateSailing(dt, axes) {
      const boat = state.boat;
      const dx = clamp(Number(axes.x) || 0, -1, 1);
      const dy = clamp(Number(axes.y) || 0, -1, 1);
      const magnitude = Math.min(1, Math.hypot(dx, dy));
      let speed = (146 + sailSpeed[state.gear.sail]) * rig().speed * (1 + perks().speed);
      if (boat.hull < boat.maxHull * 0.49) speed *= 0.78;
      if (state.line) speed *= state.reel ? 0.7 : state.line.phase === "towing" ? 0.17 : 0.43;
      fightSpeed = speed;
      const blend = 1 - Math.exp(-dt * (magnitude ? 4.5 : 3.6));
      const norm = Math.max(1, Math.hypot(dx, dy));
      boat.vx += (speed * dx / norm - boat.vx) * blend;
      boat.vy += (speed * dy / norm - boat.vy) * blend;
      if (magnitude) turn(boat, Math.atan2(dy, dx), dt, 6.2);
      const line = state.line;
      const target = entities.get(line?.targetId);
      if (line?.phase === "towing" && !state.reel && visible(target)) {
        const range = distance(boat, target);
        const force = Math.min(range * 0.23, target.size > 260 ? 120 : 62);
        if (range > 18) {
          boat.vx += (target.x - boat.x) / range * force * blend;
          boat.vy += (target.y - boat.y) / range * force * blend;
          turn(boat, Math.atan2(target.y - boat.y, target.x - boat.x), dt, 3);
        }
      }
      const pushing = false;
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
      // The boat may go anywhere. What decides whether it should is its hull and its gun.
      const pushBack = 0;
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
      // A whirlpool draws the hull in and round: nothing at its rim or its eye, strongest half way in.
      let pullX = 0, pullY = 0;
      const pool = state.event?.kind === "whirlpool" ? state.event : null;
      if (pool) {
        const ox = pool.x - boat.x, oy = pool.y - boat.y, off = Math.hypot(ox, oy);
        if (off < pool.radius && off > 1) {
          const pull = 88 * Math.sin(Math.PI * off / pool.radius);
          pullX = (ox / off - oy / off * 0.45) * pull;
          pullY = (oy / off + ox / off * 0.45) * pull;
        }
      }
      // A fish on the line leans on the boat a little, the way it is running.
      if (state.reel) {
        const lean = Math.min(22, 8 + state.reel.gap * 1.5) * state.reel.stamina;
        pullX += state.reel.pull[0] * lean;
        pullY += state.reel.pull[1] * lean;
      }
      const stepX = (boat.vx + state.drift.x + pullX + (pushing ? 26 : 0)) * dt;
      const stepY = (boat.vy + state.drift.y + pullY + (pushing ? -16 : 0)) * dt;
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
      if (state.sinking && !state.wrecked) washUp();
      if (!state.wrecked) updateSailing(dt, axes);
      refreshNeighborhood();
      maintainEncounters(dt);
      maintainShots(dt);
      maintainWeapon();
      maintainNet(dt);
      maintainIslands();
      maintainDigs(dt, Boolean(axes.dig));
      maintainLine(dt);
      maintainReel(dt);
      maintainEvents(dt);
      maintainWeather(dt);
      const docked = atPort();
      if (docked && !state.nearPort) signal("dock", distance(state.boat, state.port) <= state.port.radius ? "Mosslight Mooring" : "A trader's landing. Trade, repair and build here.", { x: state.boat.x, y: state.boat.y });
      state.nearPort = docked;
      maintainCompanion(dt);
    }

    function maintainIslands() {
      for (const island of state.islands) {
        if (island.feature !== "chest" || island.opened) continue;
        if (marks.has("chest:" + island.id)) { island.opened = true; continue; }
        if (distance(island, state.boat) > island.size * 0.36 + 80 || state.wrecked > 0) continue;
        island.opened = true;
        marks.add("chest:" + island.id);
        const crowns = 20 + Math.floor(random() * 60);
        const kinds = ["scale", "scale", "fiber", "fiber", "plate", "plate", "pearl", "salvage"];
        const id = kinds[Math.floor(random() * kinds.length)], n = 2 + Math.floor(random() * 5);
        state.credits += crowns;
        state.materials[id] += n;
        let extra = "";
        if (random() < 0.25) { state.materials.glimmer++; extra = " · +1 glimmer"; }
        gainXp(20);
        signal("treasure", "A chest on the shore · +" + crowns + " crowns · +" + n + " " + materials[id].name.toLowerCase() + extra, { x: island.x, y: island.y });
      }
    }

    // ---- the net -------------------------------------------------------------------------------------------------
    // Small plain animals need no hook: anything a Reed Rod would hold, under about 70 across, and not rare.
    function netable(item) {
      const data = species[item.species];
      return data.requiredRod === 1 && !data.rare && !data.boss && !data.hostile && !data.legend && item.size < 70;
    }

    // The harpoon: thrown at what has come up, for the animals a line cannot lift.
    function harpoon(x, y) {
      if (state.reel || state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (state.level < HARPOON_LEVEL) return refuse("The harpoon comes at level " + HARPOON_LEVEL);
      if (state.time < harpoonAt) return false;
      const boat = state.boat, dx = x - boat.x, dy = y - boat.y, range = Math.hypot(dx, dy) || 1, reach = Math.min(range, HARPOON_REACH);
      const px = boat.x + dx / range * reach, py = boat.y + dy / range * reach;
      harpoonAt = state.time + HARPOON_COOLDOWN;
      let best = null, score = Infinity;
      for (const item of entities.values()) {
        const data = species[item.species];
        if (!item.visible || data.hostile || data.vessel || data.boss || !catchable(item) || state.time < (item.restUntil ?? 0)) continue;
        const off = Math.hypot(item.x - px, item.y - py) - Math.min(90, item.size * 0.3);
        if (off < 34 && off < score) { best = item; score = off; }
      }
      signal("harpoon", "", { x: best ? best.x : px, y: best ? best.y : py, fromX: boat.x, fromY: boat.y, hit: Boolean(best) });
      if (!best) {
        signal("escape", "The harpoon found only water", { x: px, y: py, reason: "missed" });
        return true;
      }
      const data = species[best.species];
      if (!heavy(data)) {
        scare(best, 2.4);
        signal("escape", "Too small for a harpoon. Use the rod or the net.", { x: best.x, y: best.y, species: best.species, reason: "missed" });
        return true;
      }
      const rod = state.equippedRod, under = Math.max(0, data.requiredRod - rod);
      const probability = clamp((0.55 + Math.min(3, rod - data.requiredRod) * 0.12 + rig().luck + perks().luck) * Math.pow(0.3, under), 0.02, 0.97);
      if (random() >= probability) {
        if (under > 0 && data.fierce) damage(5 + data.fierce * 5, best, "The " + data.name + " turned on the boat");
        scare(best, 3);
        signal("escape", under > 0 ? "It tore the harpoon out. This one needs a higher level." : "The harpoon glanced off", { x: best.x, y: best.y, species: best.species, reason: under > 0 ? "outmatched" : "slip" });
        return true;
      }
      // A weak one comes straight in. A strong one is on the harpoon line now, and has to be fought like any other.
      if (!reelPlan(best, rod).fight) { rouse(best); return land(best, 0.8); }
      state.line = { x: best.x, y: best.y, phase: "towing", depth: 0.48, elapsed: 0, targetId: best.id, species: best.species, bait: "none", rod, harpoon: true, biteAt: 0, biteWindow: 0 };
      return startReel(best, 0.8, rod);
    }

    function net(x, y) {
      if (state.reel || state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (state.level < NET_LEVEL) return refuse("The fishing net comes at level " + NET_LEVEL);
      if (state.net || state.time < netAt) return false;
      const boat = state.boat;
      const dx = x - boat.x, dy = y - boat.y, range = Math.hypot(dx, dy) || 1;
      const reach = Math.min(range, NET_REACH);
      netAt = state.time + NET_COOLDOWN;
      state.net = { fromX: boat.x, fromY: boat.y, x: boat.x + dx / range * reach, y: boat.y + dy / range * reach, age: 0, life: 0.34 + reach / 520, radius: NET_RADIUS };
      return true;
    }

    function maintainNet(dt) {
      const cast = state.net;
      if (!cast) return;
      cast.age += dt;
      if (cast.age < cast.life) return;
      state.net = null;
      const caught = [], torn = [];
      let count = 0, xp = 0;
      for (const item of [...entities.values()]) {
        const data = species[item.species];
        if (!item.visible || data.hostile || data.boss) continue;
        const range = distance(item, cast);
        if (range > cast.radius + Math.min(30, item.size * 0.3)) {
          if (range < 190) scare(item, 1.6);
          continue;
        }
        // What is still down deep or dug in is under the net's reach, and stays there.
        if (!catchable(item) || state.time < (item.restUntil ?? 0)) continue;
        if (!netable(item)) {
          if (!torn.includes(data.name)) torn.push(data.name);
          scare(item, 2.4);
          continue;
        }
        // A shoal fills the net with several; anything else is one animal.
        const many = data.shoal || item.species === "reeffry" ? 2 + Math.floor(chance(item) * 3) : 1;
        let entry = caught.find((had) => had.species === item.species);
        for (let k = 0; k < many; k++) {
          const got = land(item, 0.6, true);
          if (!entry) caught.push(entry = { ...got, count: 0, xp: 0, gained: [] });
          entry.count++;
          entry.xp += got.xp;
          entry.total = got.total;
          entry.shiny = entry.shiny || got.shiny;
          for (const [id, n] of got.gained) {
            const had = entry.gained.find((pair) => pair[0] === id);
            if (had) had[1] += n; else entry.gained.push([id, n]);
          }
          count++;
          xp += got.xp;
        }
        item.restUntil = state.time + 9;
      }
      const message = count ? count + " in the net" : torn.length ? "The " + torn[0] + " tore through the net. It needs a rod." : "Nothing in the net";
      signal("net", message, { x: cast.x, y: cast.y, fromX: state.boat.x, fromY: state.boat.y, caught, torn, count, xp });
    }

    // ---- things on the sea floor -----------------------------------------------------------------------------------
    // A site gives itself away from 260 off (twice that with the lens). Stopped over it, holding the winch key raises
    // it; drifting off or letting go only pauses the work.
    function maintainDigs(dt, held) {
      const boat = state.boat;
      const see = state.gear.sounder ? 520 : 260;
      let site = null, nearest = 60;
      for (const dig of state.digs) {
        const range = distance(dig, boat);
        const want = !dig.done && range < see ? 1 : 0;
        dig.tell = clamp(dig.tell + clamp(want - dig.tell, -dt / 1.5, dt / 1.5), 0, 1);
        dig.working = false;
        if (dig.done) continue;
        if (want && !dig.found) {
          dig.found = true;
          if (state.time - digHint > 25 && state.wrecked <= 0) {
            digHint = state.time;
            signal("notice", "Bubbles are rising nearby. Something lies on the bottom there.", { x: dig.x, y: dig.y });
          }
        }
        if (range < nearest) { site = dig; nearest = range; }
      }
      state.digSite = site;
      state.digging = null;
      if (!site || !held || state.wrecked > 0) return;
      const threat = state.boss?.active || state.shots.some((shot) => shot.enemy) ||
        state.creatures.some((item) => item.visible && species[item.species].hostile && item.alert && distance(item, boat) < 420);
      if (threat || Math.hypot(boat.vx, boat.vy) > 45) {
        if (state.time - digHint > 4) {
          digHint = state.time;
          refuse(threat ? "No working the winch under fire. See them off first." : "Hold the boat still over it to work the winch.", { x: site.x, y: site.y });
        }
        return;
      }
      if (!site.progress) signal("dig", "", { x: site.x, y: site.y, kind: site.kind, tier: site.tier });
      site.progress = Math.min(1, site.progress + dt * (1 + perks().dig) / (2.6 + site.tier * 0.9));
      site.working = true;
      state.digging = site;
      if (site.progress >= 1) raise(site);
    }

    function raise(site) {
      site.done = true;
      site.working = false;
      marks.add("dig:" + site.id);
      state.digging = state.digSite = null;
      state.raised++;
      questTick("raise");
      const tier = site.tier;
      // A site a bottle pointed to pays double. A derelict may be bait.
      const crowns = (25 * tier + Math.floor(random() * 35 * tier)) * (site.marked ? 2 : 1);
      const ambush = Boolean(site.ghost) && state.level >= 4 && random() < 0.45;
      const gained = [];
      const give = (id, n) => {
        state.materials[id] += n;
        const had = gained.find((pair) => pair[0] === id);
        if (had) had[1] += n; else gained.push([id, n]);
      };
      const pool = digKinds[site.kind].gives;
      give(pool[0], 2 + tier + Math.floor(random() * 3));
      give(pool[1 + Math.floor(random() * (pool.length - 1))], 1 + tier + Math.floor(random() * 2));
      if (random() < 0.1 + tier * 0.08) give("glimmer", 1);
      // Now and then something comes up that is worth keeping for itself. Each can be found once.
      let curio = null;
      if (site.marked) give("pearl", 1);
      if ((site.ghost && !ambush) || random() < digKinds[site.kind].curio) {
        const missing = Object.keys(curios).filter((id) => !state.curios[id]);
        if (missing.length) {
          curio = missing[Math.floor(random() * missing.length)];
          state.curios[curio] = true;
        }
      }
      state.credits += crowns;
      const xp = gainXp(20 + tier * 18);
      signal("excavate", (site.ghost ? "Derelict searched" : digKinds[site.kind].name + " raised"), { x: site.x, y: site.y, id: site.id, kind: site.kind, tier, crowns, gained, curio, xp, marked: Boolean(site.marked), ghost: Boolean(site.ghost) });
      charted.delete(site.id);
      if (state.event?.site === site.id) {
        if (ambush) {
          // It was bait: raiders come out from behind it.
          const foes = [];
          for (let k = 0; k < 2; k++) {
            const a = random() * TAU, foe = entity("ev" + state.event.id + "/ambush" + k, k === 0 && state.level >= 12 ? "corsair" : "raider", site.x + Math.cos(a) * 240, site.y + Math.sin(a) * 240, a + Math.PI, seed);
            foe.alert = true;
            foes.push(foe);
          }
          guests.creatures.push(...foes);
        }
        endEvent(ambush ? "It was bait. Raiders!" : state.event.kind === "whirlpool" ? "The whirlpool gives up what it held" : "The derelict drifts on, lighter", { crowns, gained, curio, ambush });
      }
    }
    // The companion keeps station off the boat's quarter, and does what its kind does (see `skills`).
    let wardAt = 0;
    function maintainCompanion(dt) {
      state.tow = null;
      const boat = state.boat, cos = Math.cos(boat.angle), sin = Math.sin(boat.angle);
      const id = state.companion, data = id ? species[id] : null;
      state.escort = data ? state.escort.filter((mate) => mate.species === id).slice(0, 1) : [];
      if (!data) { towFresh = false; return; }
      const back = 30, side = 52 + Math.sin(state.time * 0.7) * 9;
      const x = boat.x - cos * back - sin * side, y = boat.y - sin * back + cos * side;
      let mate = state.escort[0];
      if (!mate) {
        const far = towFresh ? 0 : 480;
        mate = { id: "fleet-" + id, species: id, size: Math.min(data.size * 0.78, 110), x: x - cos * far, y: y - sin * far, angle: boat.angle,
          depth: Math.max(0.26, data.depth * 0.68), visible: true, buried: 0, act: "cruise", shown: 1, phase: 1 };
        state.escort.push(mate);
      }
      const follow = 1 - Math.exp(-dt * 2.2);
      let stepX = (x - mate.x) * follow, stepY = (y - mate.y) * follow;
      const stride = Math.hypot(stepX, stepY), most = (200 + Math.hypot(boat.vx, boat.vy) * 1.1) * dt;
      if (stride > most) { stepX *= most / stride; stepY *= most / stride; }
      mate.x += stepX;
      mate.y += stepY;
      turn(mate, stride > most * 0.6 ? Math.atan2(stepY, stepX) : boat.angle + Math.sin(state.time * 0.5) * 0.15, dt, 3, 4);
      towFresh = false;
      if (state.wrecked > 0) return;
      const p = perks();
      // A mender works on the hull while the boat is at sea and whole enough to float.
      if (p.mend && boat.hull > 0 && boat.hull < boat.maxHull) boat.hull = Math.min(boat.maxHull, boat.hull + p.mend * dt);
      // A warden goes for the nearest raider that has seen the boat, every twelve seconds.
      if (p.ward && state.time >= wardAt) {
        let foe = null, nearest = 300;
        for (const item of state.creatures) {
          if (!item.visible || !species[item.species].hostile || !item.alert) continue;
          const range = distance(item, boat);
          if (range < nearest) { foe = item; nearest = range; }
        }
        if (foe) {
          wardAt = state.time + 12;
          mate.x += (foe.x - mate.x) * 0.5;
          mate.y += (foe.y - mate.y) * 0.5;
          signal("ward", "", { x: foe.x, y: foe.y, species: id, target: foe.species, damage: p.ward });
          wound(foe, species[foe.species], p.ward);
        }
      }
    }

    // Things adrift: a barrel, a crate, a corked bottle, now and then a sea chest. Sail over one to take it.
    let flotsamId = 0;
    function maintainFlotsam() {
      const boat = state.boat;
      state.flotsam = state.flotsam.filter((item) => distance(item, boat) < 1500);
      // Three things adrift near the boat (it was five), one in quiet water.
      const adrift = livelyAt(boat.x, boat.y) < 0.6 ? 1 : 3;
      for (let tries = 0; state.flotsam.length < adrift && tries < 4; tries++) {
        const a = random() * TAU, d = 400 + random() * 420, x = boat.x + Math.cos(a) * d, y = boat.y + Math.sin(a) * d;
        if (distance({ x, y }, state.port) < 320 || state.islands.some((island) => distance(island, { x, y }) < island.size * 0.5 + 40)) continue;
        const pick = random();
        state.flotsam.push({ id: "f" + flotsamId++, kind: pick < 0.4 ? "barrel" : pick < 0.7 ? "crate" : pick < 0.9 ? "bottle" : "chest", x, y, angle: random() * TAU, phase: random() * TAU });
      }
      for (const item of state.flotsam) {
        if (distance(item, boat) > 36 || state.wrecked > 0) continue;
        const far = clamp(Math.hypot(item.x, item.y) / 2500, 0, 2), gained = [];
        let crowns = 0, xp = 3;
        const basic = ["scale", "fiber", "plate", "salvage"];
        const give = (material, n) => { state.materials[material] += n; gained.push([material, n]); };
        if (item.kind === "barrel") crowns = 4 + Math.floor(random() * (9 + far * 10));
        else if (item.kind === "crate") give(basic[Math.floor(random() * basic.length)], 1 + Math.floor(random() * (2 + far)));
        else if (item.kind === "bottle") { crowns = 2 + Math.floor(random() * 6); xp = 14 + Math.floor(far * 10); }
        else {
          crowns = 30 + Math.floor(random() * (50 + far * 60));
          give(random() < 0.5 ? "pearl" : "plate", 1 + Math.floor(random() * 2));
          if (random() < 0.12) give("glimmer", 1);
          xp = 20;
        }
        if (item.message) openBottle(item);
        state.credits += crowns;
        item.taken = true;
        signal("pickup", "", { x: item.x, y: item.y, kind: item.kind, crowns, gained, xp: gainXp(xp) });
      }
      state.flotsam = state.flotsam.filter((item) => !item.taken);
    }

    // The moment worth the whole voyage: something rare comes up where you can see it. And the sea feeds on itself:
    // now and then a hunter goes through a shoal.
    let huntAt = 6;
    function maintainSightings() {
      const boat = state.boat;
      for (const item of state.creatures) {
        const data = species[item.species];
        if (!item.visible || item.spent || !(data.rare || data.legend || item.shiny) || data.boss) continue;
        const up = item.shown > 0.4 && distance(item, boat) < 430 * (1 + perks().sight);
        if (up && !item.spotted && state.time > (item.spotAgain || 0)) {
          item.spotAgain = state.time + 25;
          signal("spot", "", { x: item.x, y: item.y, species: item.species, legend: Boolean(data.legend), shiny: Boolean(item.shiny) });
        }
        item.spotted = up;
      }
      if (state.time < huntAt) return;
      huntAt = state.time + 5 + random() * 6;
      for (const hunter of state.creatures) {
        const data = species[hunter.species];
        if (!hunter.visible || !data.fierce || data.boss || data.size < 60 || distance(hunter, boat) > 620 || state.line?.targetId === hunter.id) continue;
        const prey = state.schools.find((shoal) => shoal.visible && distance(shoal, hunter) < 300);
        if (!prey) continue;
        hunter.angle = Math.atan2(prey.y - hunter.y, prey.x - hunter.x);
        hunter.v = Math.min(320, 150 + data.size * 0.5);
        hunter.shown = Math.max(hunter.shown, 0.8);
        scare(prey, 2.6);
        signal("hunt", "", { x: prey.x, y: prey.y, species: hunter.species });
        break;
      }
    }

    // ---- chance events ---------------------------------------------------------------------------------------------
    // One thing at a time, two to four minutes apart, 40 to 120 seconds long, somewhere ahead of the boat. Which one
    // depends on the water and the player's level. `state.event` is { id, kind, x, y, radius, age, life, ... }.
    let eventAt = state.time + 90 + (hash(3, 7, seed ^ (state.time | 0)) * 60);
    let eventSeq = 0, stormTick = 0, bloomTick = 0;
    const inFrenzy = (target) => state.event?.kind === "frenzy" && distance(target, state.event) < state.event.radius;
    function syncGuests() {
      currentChunk = "";
      refreshNeighborhood();
    }
    function eventSpot(least = 320, most = 440) {
      const boat = state.boat, moving = Math.hypot(boat.vx, boat.vy) > 20;
      for (let k = 0; k < 8; k++) {
        const a = (moving ? Math.atan2(boat.vy, boat.vx) : boat.angle) + (random() - 0.5) * (1.2 + k * 0.6), d = least + random() * (most - least);
        const x = boat.x + Math.cos(a) * d, y = boat.y + Math.sin(a) * d;
        if (Math.hypot(x, y) > 600 && !state.islands.some((island) => distance(island, { x, y }) < island.size * 0.5 + 120)) return { x, y, a };
      }
      return null;
    }
    function beginEvent(kind, spot, life, message, extra = {}) {
      state.event = { id: ++eventSeq, kind, x: spot.x, y: spot.y, radius: 220, age: 0, life, ...extra };
      signal("event", message, { kind, stage: "start", x: spot.x, y: spot.y, life, radius: state.event.radius });
      syncGuests();
      return state.event;
    }
    function endEvent(message = "", reward = null) {
      const ev = state.event;
      if (!ev) return;
      state.event = null;
      eventAt = state.time + 120 + random() * 120;
      // What it brought dives and is gone once it is out of sight; raiders and the junk stay until dealt with or left behind.
      for (const item of [...guests.schools, ...guests.creatures]) if (species[item.species].role) { item.leaving = true; item.route = null; }
      guests.digs = guests.digs.filter((dig) => dig.marked && !dig.done);
      state.flotsam = state.flotsam.filter((item) => !item.message);
      signal("event", message, { kind: ev.kind, stage: "end", x: ev.x, y: ev.y, reward });
      syncGuests();
    }
    function pruneGuests() {
      const boat = state.boat, before = guests.schools.length + guests.creatures.length + guests.digs.length;
      const keep = (item) => !item.spent && distance(item, boat) < 1700 && !(item.leaving && item.shown < 0.05);
      guests.schools = guests.schools.filter(keep);
      guests.creatures = guests.creatures.filter(keep);
      guests.digs = guests.digs.filter((dig) => !dig.done && distance(dig, boat) < 3200);
      if (guests.schools.length + guests.creatures.length + guests.digs.length !== before) syncGuests();
    }
    // A bottle with a chart in it: the nearest thing on the sea floor is marked, and pays double when raised.
    function openBottle(item) {
      const boat = state.boat;
      let site = null, nearest = 2600;
      for (const dig of state.digs) { const range = distance(dig, boat); if (!dig.done && !dig.marked && !dig.ghost && range < nearest) { site = dig; nearest = range; } }
      if (!site) {
        const a = random() * TAU, d = 520 + random() * 300;
        site = { id: "ev" + (++eventSeq) + "/cache", kind: "cache", tier: clamp(1 + Math.floor(Math.hypot(boat.x, boat.y) / 3200), 1, 4), x: boat.x + Math.cos(a) * d, y: boat.y + Math.sin(a) * d, angle: a, progress: 0, done: false, tell: 0 };
        guests.digs.push(site);
      }
      site.marked = site.found = true;
      charted.add(site.id);
      if (state.event?.kind === "bottle") { state.event.x = site.x; state.event.y = site.y; endEvent("A chart in the bottle marks something on the sea floor", { marked: site.id, x: site.x, y: site.y }); }
      else signal("notice", "A chart in the bottle marks something on the sea floor", { x: site.x, y: site.y });
    }
    const guest = (id, kind, x, y, angle, kin) => entity("ev" + eventSeq + "/" + id, kind, x, y, angle, seed ^ eventSeq, kin);

    // `force` names the kind (for testing and for the renderer's author); otherwise the water and the level choose.
    function startEvent(force = null) {
      if (state.event) endEvent();
      const boat = state.boat, far = Math.hypot(boat.x, boat.y), level = state.level, water = state.biome;
      const here = ecologyOf(water, boat.x, boat.y);
      const small = here.species.filter((entry) => entry.role === "shoaler" || (PREY.has(entry.role) && species[entry.id].size < 60 && !species[entry.id].rare));
      const large = (residents[water] || []).filter((id) => species[id].size >= 100 && !species[id].rare && species[id].level <= here.level + 6);
      const rares = (residents[water] || []).filter((id) => species[id].rare && species[id].level <= level + 12);
      const open = !SHALLOW_WATER.has(water);
      const odds = {
        frenzy: small.length ? 3 : 0, migration: large.length && level >= 3 ? 2 : 0, bloom: 2, bottle: 2,
        storm: far > 900 ? 2 : 0, ghost: level >= 3 && far > 900 ? 1.5 : 0,
        whirlpool: DEEP_WATER.has(water) && far > 1200 && level >= 5 ? 1.5 : 0,
        merchantInTrouble: level >= 6 && far > 1500 && open ? 1 : 0,
      };
      // Not the same thing twice running.
      if (lastEvent) odds[lastEvent] = 0;
      const total = Object.values(odds).reduce((sum, n) => sum + n, 0);
      let roll = random() * total, kind = "bloom";
      for (const [id, n] of Object.entries(odds)) { roll -= n; if (roll < 0) { kind = id; break; } }
      if (force) {
        if (!Object.hasOwn(odds, force) || (force === "frenzy" && !small.length) || (force === "migration" && !large.length)) return false;
        kind = force;
      } else if (!total) return false;
      const spot = eventSpot();
      if (!spot) return false;
      lastEvent = kind;
      const tier = clamp(1 + Math.floor(far / 3200), 1, 4);
      if (kind === "frenzy") {
        const pick = small[Math.floor(random() * Math.min(3, small.length))].id, data = species[pick];
        const ev = beginEvent(kind, spot, 60 + random() * 30, "The water ahead is boiling with fish", { species: pick });
        const count = data.shoal || pick === "reeffry" ? 3 : 8;
        for (let k = 0; k < count; k++) {
          const a = k * 2.4, r = k ? 14 + (k % 4) * 12 : 0;
          const fish = guest("f" + k, pick, spot.x + Math.cos(a) * r, spot.y + Math.sin(a) * r, spot.a, { age: "adult", group: "ev" + ev.id + "/f0", leader: k ? "ev" + ev.id + "/f0" : null, grown: 0.9 });
          fish.showing = 1;
          guests.schools.push(fish);
        }
        // Something is under them, driving them up.
        const hunters = here.species.filter((entry) => !PREY.has(entry.role) && entry.role !== "apex");
        if (hunters.length) {
          const hunter = guest("h", hunters[0].id, spot.x + 40, spot.y + 30, spot.a + 2, { age: "adult" });
          hunter.showing = 0.7;
          guests.creatures.push(hunter);
        }
        ev.lead = "ev" + ev.id + "/f0";
      } else if (kind === "migration") {
        const pick = large[Math.floor(random() * large.length)], data = species[pick];
        // They cross ahead of the bow, from one side to the other.
        const side = random() < 0.5 ? 1 : -1, dx = Math.cos(spot.a + side * Math.PI / 2), dy = Math.sin(spot.a + side * Math.PI / 2);
        const sx = spot.x - dx * 420, sy = spot.y - dy * 420;
        const ev = beginEvent(kind, { x: sx, y: sy, a: spot.a }, 70 + random() * 30, "A herd of " + data.name + "s is on passage", { species: pick, radius: 260 });
        const count = 5 + Math.floor(random() * 3), lead = "ev" + ev.id + "/m0";
        for (let k = 0; k < count; k++) {
          const back = k * (40 + data.size * 0.25), off = (k % 2 ? 1 : -1) * (k ? 26 + data.size * 0.12 : 0);
          const one = guest("m" + k, pick, sx - dx * back - dy * off, sy - dy * back + dx * off, Math.atan2(dy, dx), { age: k === 0 || k === 3 ? "alpha" : k >= count - 2 ? "baby" : "adult", group: lead, leader: null });
          one.showing = 0.8;
          one.route = { dx, dy, speed: 52 };
          (PREY.has(data.role) ? guests.schools : guests.creatures).push(one);
        }
        ev.lead = lead;
      } else if (kind === "bloom") {
        beginEvent(kind, spot, 80 + random() * 40, "The water ahead is glowing", { radius: 280 });
        bloomTick = 0;
      } else if (kind === "storm") {
        const ev = beginEvent(kind, { x: boat.x, y: boat.y }, 60 + random() * 60, "The sky is closing in. Shorten sail.", { radius: 900 });
        if (rares.length) {
          const one = guest("s", rares[Math.floor(random() * rares.length)], spot.x, spot.y, spot.a, { age: "adult" });
          one.showing = 0.7;
          guests.creatures.push(one);
          ev.species = one.species;
        }
      } else if (kind === "ghost") {
        const ev = beginEvent(kind, spot, 100, "A ship with no one aboard is drifting ahead", { radius: 120 });
        const drift = random() * TAU;
        guests.digs.push({ id: "ev" + ev.id + "/ghost", kind: "wreck", tier, x: spot.x, y: spot.y, angle: drift, progress: 0, done: false, tell: 1, found: true, ghost: true, drift: [Math.cos(drift) * 8, Math.sin(drift) * 8] });
        ev.site = "ev" + ev.id + "/ghost";
      } else if (kind === "whirlpool") {
        const ev = beginEvent(kind, spot, 70 + random() * 30, "The sea ahead is turning", { radius: 330 });
        guests.digs.push({ id: "ev" + ev.id + "/relic", kind: "relic", tier: Math.min(4, tier + 1), x: spot.x, y: spot.y, angle: 0, progress: 0, done: false, tell: 1, found: true, whirl: true });
        ev.site = "ev" + ev.id + "/relic";
      } else if (kind === "bottle") {
        const ev = beginEvent(kind, spot, 90, "Something glints in the water ahead", { radius: 40 });
        state.flotsam.push({ id: "ev" + ev.id + "/bottle", kind: "bottle", message: true, x: spot.x, y: spot.y, angle: random() * TAU, phase: random() * TAU });
      } else {
        // The trading junk, with raiders on it. One already near is the one in trouble; otherwise one sails in.
        let junk = state.creatures.find((item) => item.visible && species[item.species].vessel && distance(item, boat) < 1300);
        const ev = beginEvent(kind, junk || spot, 120, "The Kettle & Shell is being chased. Sink the raiders.", { radius: 300, foes: [], left: 0 });
        if (!junk) { junk = guest("junk", "merchant", spot.x, spot.y, spot.a); guests.creatures.push(junk); }
        const count = level >= 15 ? 3 : 2;
        for (let k = 0; k < count; k++) {
          const a = spot.a + 2 + k * 1.1, foe = guest("r" + k, "raider", junk.x + Math.cos(a) * 170, junk.y + Math.sin(a) * 170, a + Math.PI);
          foe.alert = true;
          guests.creatures.push(foe);
          ev.foes.push(foe.id);
        }
        ev.left = count;
        ev.x = junk.x; ev.y = junk.y;
      }
      syncGuests();
      return true;
    }
    let lastEvent = null;

    function maintainEvents(dt) {
      const boat = state.boat, ev = state.event;
      pruneGuests();
      if (!ev) {
        state.storm = Math.max(0, state.storm - dt / 10);
        if (state.time < eventAt) return;
        // Not at a mooring, not in the home shallows, not in a fight, not with a fish on, not before the rod is learned.
        eventAt = state.time + 15;
        if (state.wrecked > 0 || state.sinking || state.reel || state.boss || state.level < 2 || atPort() || Math.hypot(boat.x, boat.y) < 700) return;
        if (!startEvent()) return;
        eventAt = Infinity;
        return;
      }
      ev.age += dt;
      const lead = ev.lead && entities.get(ev.lead);
      if (lead) { ev.x = lead.x; ev.y = lead.y; }
      if (ev.kind === "storm") {
        // Up over twelve seconds, down over the last twelve; it travels with the boat.
        ev.x = boat.x; ev.y = boat.y;
        state.storm = clamp(Math.min(ev.age / 12, (ev.life - ev.age) / 12), 0, 1);
        stormTick += dt;
        if (stormTick > 4) {
          stormTick = 0;
          if (state.storm > 0.6 && Math.hypot(boat.vx, boat.vy) > 110 && state.wrecked <= 0) damage(2, null, "A sea broke over the bow. Slow down.", "storm");
        }
      } else if (ev.kind === "bloom") {
        // Inside the glow, four times as many are shiny or mutants.
        bloomTick -= dt;
        if (bloomTick <= 0) {
          bloomTick = 2;
          for (const item of entities.values()) {
            const data = species[item.species];
            if (item.bloomed || !data.role || data.legend || distance(item, ev) > ev.radius) continue;
            item.bloomed = true;
            if (!item.shiny && random() < 0.12) item.shiny = true;
            if (!item.strain && random() < Math.min(0.6, 3 * mutantRateAt(state.biome, Math.hypot(item.x, item.y)))) { item.strain = 1 + Math.floor(random() * 65535); item.level = Math.min(MAX_LEVEL, item.level + 1); }
          }
        }
      } else if (ev.kind === "ghost") {
        const hulk = guests.digs.find((dig) => dig.id === ev.site);
        if (hulk) {
          // It drifts until someone comes alongside.
          if (distance(hulk, boat) > 140 && !hulk.working) { hulk.x += hulk.drift[0] * dt; hulk.y += hulk.drift[1] * dt; }
          ev.x = hulk.x; ev.y = hulk.y;
        }
      } else if (ev.kind === "whirlpool") {
        stormTick += dt;
        if (stormTick > 3) {
          stormTick = 0;
          if (distance(boat, ev) < 150 && state.wrecked <= 0) damage(3, null, "The whirlpool is grinding the hull");
        }
      } else if (ev.kind === "merchantInTrouble") {
        // Raiders that have lost the boat still count: sail off and the chance is gone.
      }
      if (!state.event) return;
      const working = guests.digs.some((dig) => dig.id === ev.site && dig.working);
      if ((ev.age >= ev.life && !working) || distance(ev, boat) > 1500 || state.sinking) {
        endEvent(ev.kind === "storm" ? "The sky clears" : ev.kind === "merchantInTrouble" ? "The Kettle & Shell has got away on its own" : "");
      }
    }

    // The sky over the boat. Which kind comes from the water and the clime; how much from a slow field that drifts
    // with time, so it comes and goes. One kind fades out before the next fades in.
    function maintainWeather(dt) {
      const boat = state.boat, sky = state.weather, water = state.biome, far = Math.hypot(boat.x, boat.y);
      const wet = noise(boat.x / 2200 + state.time / 400, boat.y / 2200, seed ^ 515);
      const clime = noise(boat.x / 1500, boat.y / 1500, seed ^ 99173);
      const shore = state.islands.some((island) => distance(island, boat) < island.size * 0.5 + 420);
      let kind = "clear", amount = 0;
      if (water === "ice") { kind = "snow"; amount = 0.3 + 0.7 * wet; }
      else if (water === "volcano") { kind = "ash"; amount = 0.5 + 0.5 * wet; }
      else if (water === "marsh") { kind = wet > 0.5 ? "fireflies" : "mist"; amount = 0.4 + 1.2 * Math.abs(wet - 0.5); }
      else if (water === "mangrove" || water === "kelp") {
        if (wet > 0.42) { kind = "rain"; amount = (wet - 0.42) * 2.4; }
        else if (wet < 0.22) { kind = "mist"; amount = (0.22 - wet) * 4; }
      } else if (water === "reef" || water === "shelf" || water === "shoal") {
        if (shore && wet > 0.45) { kind = water === "reef" || clime < 0.5 ? "petals" : "leaves"; amount = (wet - 0.45) * 3; }
        else if (wet > 0.8) { kind = "rain"; amount = (wet - 0.8) * 4; }
      } else if (wet > 0.66) { kind = "rain"; amount = (wet - 0.66) * 3.5; }
      if (state.storm > 0.05) {
        if (kind !== "snow" && kind !== "ash") kind = clime > 0.62 && far > 2300 ? "snow" : "rain";
        amount = Math.max(amount, state.storm);
      }
      amount = clamp(amount, 0, 1);
      if (kind !== sky.kind) {
        sky.amount = Math.max(0, sky.amount - dt / 5);
        if (sky.amount <= 0.02) sky.kind = kind;
      } else sky.amount = clamp(sky.amount + clamp(amount - sky.amount, -dt / 8, dt / 8), 0, 1);
      const a = noise(state.time / 120, 7.3, seed ^ 771) * TAU * 2, blow = 0.15 + 0.35 * wet + 0.5 * state.storm;
      sky.wind[0] += (Math.cos(a) * blow - sky.wind[0]) * (1 - Math.exp(-dt * 0.5));
      sky.wind[1] += (Math.sin(a) * blow - sky.wind[1]) * (1 - Math.exp(-dt * 0.5));
      sky.storm = state.storm;
    }

    function eligibleWater(item) {
      return true;
    }

    let tooDeep = null;
    function chooseTarget(x, y) {
      const point = { x, y };
      const boat = state.boat;
      let best = null;
      let direct = null;
      let directDistance = Infinity;
      let score = Infinity;
      tooDeep = null;
      for (const item of entities.values()) {
        if (!visible(item) || species[item.species].hostile) continue;
        if (distance(boat, item) > (species[item.species].boss ? 430 : 298 + state.equippedRod * 27)) continue;
        const fromClick = distance(point, item);
        const selected = fromClick - Math.min(125, item.size * 0.20);
        if (fromClick > Math.max(124, item.size * (species[item.species].boss ? 0.47 : 0.34))) continue;
        if (state.time < (item.restUntil ?? 0)) continue;
        // Only what has come up can be hooked.
        if (!catchable(item)) { tooDeep = item; continue; }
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
          if (!visible(item) || !catchable(item) || species[item.species].bait !== state.equippedBait || state.time < (item.restUntil ?? 0)) continue;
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
      if (state.reel || state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (state.line) return fish();
      const target = chooseTarget(x, y);
      const maxRange = 250 + state.equippedRod * 29;
      const point = { x, y };
      if (target && species[target.species].boss) {
        if (!target.asleep) return refuse("A line will not hold it. Scroll to the gun and click to fire.", { x: target.x, y: target.y });
        signal("cast", "", { x: target.x, y: target.y, species: target.species });
        return provoke(target);
      }
      if (distance(point, state.boat) > maxRange && (!target || distance(target, state.boat) > maxRange)) {
        return refuse("Move closer to cast there", { x, y });
      }
      if (!target && tooDeep) return refuse("It is too deep to hook. Wait for it to come up.", { x: tooDeep.x, y: tooDeep.y });
      if (!target) return refuse("Try a ripple or a moving shadow", { x, y });
      const data = species[target.species];
      if (heavy(data)) return refuse(state.level >= HARPOON_LEVEL ? "Too heavy for a line. Scroll to the harpoon." : "Too heavy for a line. The harpoon comes at level " + HARPOON_LEVEL + ".", { x: target.x, y: target.y });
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
      // Hooked: from here the line is in `maintainReel`'s hands.
      if (line.phase === "towing") return;
      if (distance(target, state.boat) > 360 + (line.rod ?? state.equippedRod) * 37) {
        return endLine("You sailed beyond the line", "range");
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
      // You may try anything. Whether the hook sets is a small matter of luck and timing. What is no stronger than
      // you comes straight in; anything stronger has to be fought (see `startReel`).
      const under = Math.max(0, data.requiredRod - rod);
      const probability = clamp(0.5 + data.chance * 0.5 + quality * 0.4 + Math.min(3, rod - data.requiredRod) * 0.05 + baitBonus + rig().luck + perks().luck - under * 0.1 + (inFrenzy(target) ? 0.25 : 0), 0.2, 0.98);
      const firstCatch = state.catches === 0 && target.species === "reeffry" && quality > 0.53;
      if (!firstCatch && random() >= probability) {
        if (under > 0 && data.fierce) damage(5 + data.fierce * 5, target, "The " + data.name + " turned on the boat");
        return endLine(under > 0 ? "Far too strong for this rod" : "It shook free", under > 0 ? "outmatched" : "slip");
      }
      if (!reelPlan(target, rod).fight) { rouse(target); return land(target, quality); }
      return startReel(target, quality, rod);
    }

    // ---- the tug of war ------------------------------------------------------------------------------------------
    // Only an animal stronger than the player fights: one of a higher level, a legend, a colossus or an alpha. It runs
    // (`state.reel.pull`, a unit vector) and the boat has to be sailed the other way to tire it (`stamina` 1 to 0).
    // Sitting still or going with it loads the line (`tension` 0 to 1), and so does hauling for too long without a
    // moment's rest. Every second or two it turns.
    const FIGHT_HOLD = 3;   // seconds of steady hauling before the line starts to load
    function reelPlan(target, rod = state.equippedRod) {
      const data = species[target.species];
      const level = target.level || data.level || 1;
      const gap = Math.max(0, level - state.level);
      const alpha = target.age === "alpha", legend = Boolean(data.legend), giant = data.rarity === "Colossal";
      const fight = gap > 0 || alpha || legend || giant;
      const under = Math.max(0, data.requiredRod - rod);
      // Seconds of sailing dead against it, with a plain rod and no help.
      const seconds = clamp((4.5 + 2.6 * gap) * (alpha ? 1.5 : 1) * (legend ? 2 : data.rare ? 1.2 : 1) * (giant ? 1.3 : 1) * (target.shiny ? 1.15 : 1) *
        (1 + 0.5 * under) * (target.age === "baby" ? 0.6 : 1) * (inFrenzy(target) ? 0.8 : 1), 3, 75);
      return { fight, gap, seconds: fight ? Math.round(seconds * 10) / 10 : 0, under, hard: (alpha ? 1.25 : 1) * (legend ? 1.4 : 1) };
    }
    // Hooking or spearing a young one brings its alpha, if it has one and it has not already done this once.
    function rouse(target) {
      const guard = target.age === "baby" && target.leader ? entities.get(target.leader) : null;
      if (!guard || !guard.visible || guard.age !== "alpha" || guard.rammed || guard.ram) return;
      guard.ram = true;
      guard.ramUntil = state.time + 9;
      signal("charge", "The big " + species[guard.species].name + " is coming for the boat", { x: guard.x, y: guard.y, species: guard.species });
    }
    // How long until it next changes direction: 1.2 to 3 seconds, and nearer 1.2 the stronger it is.
    function nextTurn(gap) {
      return 1.2 + random() * Math.max(0.4, 1.8 - gap * 0.15);
    }
    function startReel(target, quality, rod) {
      const data = species[target.species], line = state.line, boat = state.boat;
      rouse(target);
      const plan = reelPlan(target, rod);
      line.phase = "towing";
      line.quality = quality;
      // It bolts away from the boat, more or less.
      const away = Math.atan2(target.y - boat.y, target.x - boat.x) + (random() - 0.5) * 0.8;
      const steep = Math.min(plan.gap, 12);
      state.reel = {
        id: target.id, species: target.species, name: data.name, level: target.level || data.level || 1, x: target.x, y: target.y,
        pull: [Math.cos(away), Math.sin(away)], stamina: 1, tension: 0, gap: plan.gap, age: target.age || "adult",
        // Rough seconds to land it, seconds on the line so far, when it next turns, how long the boat has hauled
        // without a rest (the line starts to load at `FIGHT_HOLD`), the line's length, and what the catch card will need.
        seconds: plan.seconds, elapsed: 0, turnIn: nextTurn(plan.gap), hauled: 0,
        reach: Math.max(220, distance(target, boat) + 60), quality, under: plan.under,
        // How fast the hauling tires it (rod, the right bait, a clean strike), how fast the line loads when it is
        // given its head, how fast it loads from hauling too long, and how fast the animal gets its wind back (a second off it costs
        // half a second of hauling against an easy one, a second and a half against a hard one).
        power: 1 + 0.05 * (rod - 1) + (line.bait !== "none" && line.bait === data.bait ? 0.15 : 0) + (quality >= 0.8 ? 0.1 : 0),
        rise: (0.16 + 0.02 * steep) * plan.hard, strain: 0.07 + 0.008 * steep, regen: (0.5 + 0.1 * Math.min(plan.gap, 10)) / plan.seconds,
      };
      signal("reel", "", { stage: "start", species: target.species, name: data.name, level: state.reel.level, gap: plan.gap, age: state.reel.age, seconds: plan.seconds, pull: [...state.reel.pull], x: target.x, y: target.y });
      return true;
    }
    // The line parts: the animal is gone, and one that bites takes a piece of the hull with it.
    function breakReel(message) {
      const reel = state.reel;
      if (!reel) return false;
      const target = entities.get(reel.id), data = species[reel.species];
      state.reel = null;
      // It stays where the fight left it instead of swimming all the way home.
      if (target) { target.baseX = target.goalX = target.x; target.baseY = target.goalY = target.y; }
      endLine(message, "break");
      if (data.fierce && target) damage(reel.under > 0 ? 5 + data.fierce * 5 : 3 + data.fierce * 3, target, "The " + data.name + " turned on the boat");
      return false;
    }
    // The arrow keys no longer answer a pull: the boat does. Kept so an old input layer can go on calling it.
    function reel() {
      return false;
    }
    // It turns: somewhere on the far side of it from the boat, and at least sixty degrees off the way it was going.
    // The stronger it is, the sharper the turn can be.
    function turnReel(now, target) {
      const boat = state.boat;
      const was = Math.atan2(now.pull[1], now.pull[0]), away = Math.atan2(target.y - boat.y, target.x - boat.x);
      const swing = (1.05 + random() * (0.5 + Math.min(1.05, now.gap * 0.12))) * (random() < 0.5 ? -1 : 1);
      let next = was + swing;
      // Never back through the boat: if the turn points within about 80 degrees of the hull, it goes the other way.
      if (Math.cos(next - away) < -0.15) next = was - swing;
      if (Math.cos(next - away) < -0.15) next = away + (Math.sin(was - away) > 0 ? -1.2 : 1.2);
      now.pull = [Math.cos(next), Math.sin(next)];
      now.turnIn = nextTurn(now.gap);
      signal("reel", "", { stage: "turn", pull: [...now.pull], x: target.x, y: target.y });
    }
    function maintainReel(dt) {
      const now = state.reel;
      if (!now) return;
      const target = entities.get(now.id), boat = state.boat;
      if (!state.line || !visible(target)) { state.reel = null; if (state.line) endLine("The shadow disappeared", "gone"); return; }
      now.elapsed += dt;
      // The line has a length. At the end of it the animal is dragged with the boat; if even that cannot keep it in
      // reach, the line has run out.
      const dx = target.x - boat.x, dy = target.y - boat.y, range = Math.hypot(dx, dy) || 1;
      const haul = range > now.reach ? Math.min(range - now.reach, 520 * dt) : 0;
      if (haul) { target.x -= dx / range * haul; target.y -= dy / range * haul; }
      if (range - haul > now.reach + 70) return void breakReel("You sailed beyond the line");
      now.x = state.line.x = target.x;
      now.y = state.line.y = target.y;
      now.turnIn -= dt;
      if (now.turnIn <= 0) turnReel(now, target);
      // The tug of war: how squarely the boat is sailing against the pull.
      const speed = Math.hypot(boat.vx, boat.vy), moving = speed > 30;
      const along = moving ? (boat.vx * now.pull[0] + boat.vy * now.pull[1]) / speed : 0;
      const grip = moving ? clamp((-along - 0.3) / 0.5, 0, 1) : 0;
      // Hauling is sailing against it at better than six tenths of what the boat can make with a fish on. Only
      // letting the boat run down eases it: half a second of that and the count of seconds hauled is gone.
      if (speed <= fightSpeed * 0.6) now.hauled = Math.max(0, now.hauled - dt * 8);
      else if (grip > 0) now.hauled += dt;
      if (grip > 0) {
        now.stamina -= dt * grip * (now.power + perks().reel) / now.seconds;
        // A fresh haul takes the load off the line; one kept up too long puts it back on.
        now.tension += dt * (now.hauled < FIGHT_HOLD ? -0.12 : now.strain);
      } else {
        now.stamina = Math.min(1, now.stamina + dt * now.regen);
        // Still, or going its way: the line loads. Across the pull it neither loads nor eases.
        if (!moving || along > 0.3) now.tension += dt * now.rise * (along > 0.3 ? 1.5 : 1);
      }
      now.tension = clamp(now.tension, 0, 1);
      if (now.stamina <= 0) {
        now.stamina = 0;
        state.reel = null;
        land(target, now.quality);
      } else if (now.tension >= 1) breakReel(now.under > 0 ? "It broke the line. This one needs a higher level." : now.gap > 0 ? "The line snapped. It is " + now.gap + (now.gap === 1 ? " level" : " levels") + " above you." : "The line snapped");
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
      state.reel = null;
      signal("escape", message, { x: line.x, y: line.y, species: line.species, reason });
      return true;
    }

    // `quiet` is for the net: the catch is counted the same way, but the caller reports it (one card for the whole haul).
    function land(target, quality, quiet = false) {
      const data = species[target.species];
      if (data.rare || data.boss) mark(target);
      else target.restUntil = state.time + 2.6;
      if (!quiet) state.line = state.reel = null;
      state.catches++;
      questTick("catch", target.species);
      if (quiet) questTick("net");
      state.inventory[target.species]++;
      state.seen[target.species] = true;
      state.known[target.species] = true;
      const first = !state.caught[target.species];
      state.caught[target.species] = (state.caught[target.species] || 0) + 1;
      // The parts come off the catch at once; the catch itself goes in the hold to sell.
      const gained = [];
      // A mutant is worth half as much again.
      const strain = target.strain || 0;
      if (data.material) {
        // The young give half (never nothing), the alpha double, and a mutant half as much again on top.
        const age = target.age === "baby" ? Math.max(1, Math.floor(data.amount / 2)) : target.age === "alpha" ? data.amount * 2 : data.amount;
        const amount = strain ? Math.ceil(age * 1.5) : age;
        state.materials[data.material] += amount;
        gained.push([data.material, amount]);
      }
      const shiny = Boolean(target.shiny);
      if (shiny) {
        state.materials.glimmer += 1;
        gained.push(["glimmer", 1]);
        target.shiny = false;
      }
      // A pearl now and then, for a companion with a nose for them.
      if (perks().pearl && random() < perks().pearl) {
        state.materials.pearl += 1;
        const had = gained.find((pair) => pair[0] === "pearl");
        if (had) had[1] += 1; else gained.push(["pearl", 1]);
      }
      // Something worth keeping a piece of: a legend, an alpha, anything big. (Sleepers are shot, not landed: `wound`.)
      const big = target.age === "alpha" || target.size >= 140 || (target.age !== "baby" && data.size >= 140);
      const trophy = !quiet && (big || data.legend || data.boss) ? giveTrophy(target.species) : undefined;
      if (data.legend) marks.add("legend:" + target.species);
      // With its leader taken, a group breaks up.
      for (const other of entities.values()) if (other.leader === target.id) { other.leader = null; other.alarm = Math.max(other.alarm, 3.2); other.dart = 0; }
      const worth = (4 + data.requiredRod * 3) * (target.age === "alpha" ? 2 : target.age === "baby" ? 0.5 : 1) * (inFrenzy(target) ? 1.5 : 1);
      const xp = gainXp(Math.round(worth) + (first ? 20 : 0) + (shiny ? 30 : 0) + (data.rare ? 10 : 0) + (strain ? 8 : 0));
      const result = { x: target.x, y: target.y, species: target.species, quality, first, shiny, gained, total: state.caught[target.species], xp, level: target.level || 1, strain, age: target.age || "adult", size: target.size, big, trophy };
      if (quiet) return result;
      signal("catch", data.name + " caught", result);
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
          state.credits += data.salvage;
          signal("harvest", "+" + data.salvage + " crowns", { species: id });
          return true;
        case "tame":
        case "befriend":
          if (!data || !state.inventory[id] || state.tamed[id] || !globalThis.HushWorld.canBefriend(id)) return false;
          state.inventory[id]--;
          state.tamed[id] = true;
          if (!state.friends.includes(id)) state.friends.push(id);
          if (!state.companion) { state.companion = id; syncHull(); }
          signal("befriend", "", { species: id, x: state.boat.x, y: state.boat.y, companion: state.companion === id });
          return true;
        // `companion` sets who swims with the boat ("" for no one); `fleet` is the old name and toggles.
        case "companion":
        case "fleet": {
          const next = id === null || id === undefined || id === "" || (action === "fleet" && id === state.companion) ? null : id;
          if (next && !state.friends.includes(next)) return false;
          if (next === state.companion) return true;
          state.companion = next;
          syncHull();
          signal("companion", "", { species: next, x: state.boat.x, y: state.boat.y });
          return true;
        }
        case "wear": {
          // An owned item's id puts it on; "slot=" takes that slot off.
          const text = String(id ?? "");
          if (text.endsWith("=")) {
            const slot = text.slice(0, -1);
            if (!FORGE_SLOTS.includes(slot)) return false;
            state.worn[slot] = null;
          } else {
            const item = forgeById[text];
            if (!item || !state.forged.includes(item.id)) return false;
            state.worn[item.slot] = item.id;
          }
          syncHull();
          return true;
        }
        case "forge": {
          const item = forgeById[id];
          if (!item || state.forged.includes(item.id)) return false;
          if (!atPort()) return refuse("Sail to the mooring or a trader's landing to use the forge");
          if (state.level < item.level) return refuse("Reach level " + item.level + " to make the " + item.name);
          if (item.from && !state.forged.includes(item.from)) return refuse("Make the " + forgeById[item.from].name + " first");
          const lacking = Object.entries(item.needs.trophies).find(([key, n]) => (state.trophies[key] || 0) < n);
          if (lacking) return refuse("You need " + (lacking[1] > 1 ? lacking[1] + " trophies" : "a trophy") + " from " + (trophyNames[lacking[0]] || "the " + species[lacking[0]].name));
          if (!pay({ credits: item.needs.crowns, ...item.needs.materials })) return refuse("You need more materials or crowns");
          for (const [key, n] of Object.entries(item.needs.trophies)) if ((state.trophies[key] -= n) <= 0) delete state.trophies[key];
          state.forged.push(item.id);
          state.worn[item.slot] = item.id;
          syncHull("add");
          signal("forge", item.name + " made", { id: item.id, slot: item.slot, rung: item.rung });
          return true;
        }
      }
      switch (action) {
        case "setLook": {
          const [part, colour] = String(id).split("=");
          if (!looks[part]?.includes(colour)) return false;
          state.look[part] = colour;
          return true;
        }
        case "setTool":
          state.tool = id === "gun" ? "gun" : id === "net" && state.level >= NET_LEVEL ? "net" : id === "harpoon" && state.level >= HARPOON_LEVEL ? "harpoon" : "rod";
          return true;
        case "useBoat":
          if (!state.boats[id] || state.boatId === id) return false;
          launch(id);
          signal("purchase", boats.byId[id].name + " launched");
          return true;
        case "wearDeco":
          if (!state.decos[id]) return false;
          state.wearing[id] = !state.wearing[id];
          return true;
        case "buyDeco": {
          const deco = boats.decos[id];
          if (!deco || state.decos[id]) return false;
          if (!pay(deco.cost)) return refuse("Not enough glimmer. Only shiny catches give it.");
          state.decos[id] = state.wearing[id] = true;
          signal("purchase", deco.name + " fitted");
          return true;
        }
        case "buyBoat": {
          const boat = boats.byId[id];
          if (!boat || state.boats[id]) return false;
          if (state.level < boat.level) return refuse("Reach level " + boat.level + " to build the " + boat.name);
          if (!atPort()) return refuse("Sail to the mooring or a trader's landing to build a boat");
          if (!pay(boat.cost)) return refuse("You need more materials or crowns");
          state.boats[id] = true;
          launch(id);
          signal("purchase", boat.name + " launched");
          return true;
        }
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
          if (id === "rod") return refuse("The rod grows with your level");
          if (state.level < (level.level || 1)) return refuse("Needs level " + level.level);
          if (!pay(level.cost)) return refuse("You need more materials or crowns");
          state.gear[id]++;
          if (id === "rod") state.equippedRod = state.gear.rod;
          if (id === "keel" || id === "draft") syncHull("add");
          signal("purchase", level.name + " fitted");
          return true;
        }
        case "repair": {
          const cost = getRepairCost();
          if (!cost) return false;
          if (state.favour > 0) state.favour--;
          else if (!pay({ credits: cost })) return refuse("You need more crowns");
          state.boat.hull = state.boat.maxHull;
          signal("purchase", "The hull is patched");
          return true;
        }
      }
      return false;
    }

    function serialize() {
      return {
        version: 1, rev: 2, seed, rng, time: state.time, boat: { ...state.boat },
        gear: { ...state.gear }, equippedRod: state.equippedRod,
        inventory: { ...state.inventory }, materials: { ...state.materials },
        bait: { ...state.bait }, equippedBait: state.equippedBait, credits: state.credits,
        seen: { ...state.seen }, known: { ...state.known }, tamed: { ...state.tamed },
        companion: state.companion, friends: [...state.friends], forged: [...state.forged], worn: { ...state.worn }, trophies: { ...state.trophies },
        passiveIn: state.passiveIn, catches: state.catches,
        marks: [...marks], rareClock: [...rareClock], line: state.line && !state.reel ? { ...state.line } : null,
        sunk: state.sunk, favour: state.favour, xp: state.xp, boatId: state.boatId, boats: Object.keys(state.boats),
        decos: Object.keys(state.decos), wearing: Object.keys(state.wearing).filter((id) => state.wearing[id]), caught: { ...state.caught },
        curios: Object.keys(state.curios), raised: state.raised,
        look: { ...state.look }, quests: state.quests.map((q) => ({ ...q, reward: { ...q.reward } })),
      };
    }

    syncRod(false);
    const world = { state, update, biomeAt, ecology, startEvent, livelyAt, piracyAt, atPort, getRepairCost, cast, fish, reel, reelPlan, fire, net, harpoon, adjustLine, interact, serialize };
    latestWorld = world;
    return world;
  }

  globalThis.HushWorld = { create, roles: ROLES, mergedMaterials,
    // What lives at a point: the water there, its danger level, the pyramid of roles, the species with their share of
    // spawn groups, and how many are mutants. It reads the water from the world made last (`world.ecology` is the
    // same thing on a world of your own); `ecologyOf(biome, x, y)` needs no world at all.
    ecology: (x, y) => (latestWorld ? latestWorld.ecology(x, y) : ecologyOf("shelf", x, y)), ecologyOf, looks, FLEET_MAX, companionSkill, skills: skillTable, forge, forgeState, forgeSlots: FORGE_SLOTS, trophyNames, canBefriend: (id) => { const d = species[id]; return Boolean(d && !d.boss && !d.hostile && !d.vessel && !d.machine && d.size <= 160); }, HARPOON_LEVEL, heavy, biomes, materials, baits, gear, species, weapon, boats, levelFor, xpForLevel, MAX_LEVEL, NET_LEVEL, curios, digKinds };
}());
