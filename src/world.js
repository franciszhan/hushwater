// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can quiet fishing make the sight of a huge creature feel exciting?
// Date: 2026-12-07
(function () {
  "use strict";

  const biomes = {
    shelf: { name: "Sunwash Shelf", color: "#559f99", description: "Open blue-green water" },
    kelp: { name: "Kelpwater", color: "#668f64", description: "Green water rich in unusual life" },
    shoal: { name: "Chalk Shoals", color: "#9bbda2", gear: "draft", description: "Pale limestone shallows over bright sand" },
    current: { name: "Ravel Current", color: "#386e88", gear: "sail", description: "Fast water: a sail makes good way here" },
    trench: { name: "Blackglass Trench", color: "#273c5b", gear: "keel", description: "Black water: take a sturdy hull" },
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
    scale: { name: "Scales", description: "Small fish give scales. At Sail & keel, 8 scales and 40 crowns buy the Windcloth Sail at level 3." },
    fiber: { name: "Sinew & fiber", description: "Collect fiber from rays and newts. Spend it on sails, rod fittings and keels." },
    plate: { name: "Shell plates", description: "Catch shellbacks for plates. The Gunsmith needs 4 plates for the Deck Cannon at level 4." },
    pearl: { name: "Tide pearls", description: "Raise finds and catch deep-water animals. Pearls pay for advanced weapons, sails and keels." },
    salvage: { name: "Salvage", description: "Collect floating wreckage from raiders. The Gunsmith needs 5 salvage for the Long Nine at level 8." },
    glimmer: { name: "Glimmer", description: "Shiny catches and chests give glimmer. Spend it on Decorations and special equipment at the Forge." },
  };
  // Materials that no longer exist, and what an old save's stock of each turns into (kept id, how many old for one new).
  const mergedMaterials = { chitin: ["plate", 1], hide: ["fiber", 1], ink: ["pearl", 2], frost: ["pearl", 2] };

  const baits = {
    none: { name: "Bare hook", description: "A plain hook that any small fish might take.", price: 0 },
    worm: { name: "Sea Worm", description: "Draws small fish, leaf-finned rays, and other light swimmers.", price: 2 },
    shrimp: { name: "Reef Shrimp", description: "Draws shellbacks, swift swimmers, and many ribbon eels.", price: 4 },
    glow: { name: "Glow Slug", description: "A faint light for unusual newts and creatures of the deep.", price: 6 },
  };

  // Things carried and used (`state.items`, `interact("use", id)`, brewed at a port with `interact("brew", id)`).
  // `kind`: "heal" mends, "buff" lasts `seconds`, "tool" does one thing at once, "bait" is one of the baits above
  // (using it puts it on the hook, as `selectBait` does; its count is `state.bait[id]`). `glyph` and `tint` are for the
  // wheel. `stats` are added to the boat's perks while the buff lasts. `level` is the player level it can be brewed at.
  const ITEM_LIST = [
    { id: "tar", name: "Hull Tar", kind: "heal", glyph: "tar", tint: "#4a382c", max: 5, level: 1, recipe: { fiber: 2, scale: 2 }, seconds: 6, heal: 0.35, text: "Mends 35% of the hull over six seconds." },
    { id: "kit", name: "Repair Kit", kind: "heal", glyph: "kit", tint: "#5aa878", max: 3, level: 1, recipe: null, price: 90, text: "Makes the whole hull good at once. Sold at any port. Press T at sea." },
    { id: "tea", name: "Kettle Tea", kind: "buff", glyph: "tea", tint: "#c98a3a", max: 5, level: 2, recipe: { fiber: 2 }, seconds: 45, stats: { speed: 0.2 }, text: "+20% speed for 45 seconds." },
    { id: "tonic", name: "Ginger Fizz", kind: "buff", glyph: "flask", tint: "#f0a23c", max: 5, level: 2, recipe: { fiber: 1, scale: 1 }, seconds: 40, energy: 0.5, drain: 0.5, gain: 2, text: "Half the breath back at once. For 40 seconds sprinting costs half, rest gives double." },
    { id: "baitoil", name: "Bait Oil", kind: "buff", glyph: "oil", tint: "#e8c85a", max: 5, level: 3, recipe: { scale: 3 }, seconds: 90, stats: { luck: 0.15 }, text: "Hooks hold better for 90 seconds." },
    { id: "chum", name: "Chum", kind: "tool", glyph: "chum", tint: "#b4504a", max: 5, level: 4, recipe: { scale: 4 }, seconds: 25, radius: 460, text: "Brings the fish nearby up and in for 25 seconds." },
    { id: "powder", name: "Gunner's Powder", kind: "buff", glyph: "powder", tint: "#5a5f6a", max: 5, level: 5, recipe: { plate: 2, salvage: 1 }, seconds: 40, stats: { damage: 0.25 }, text: "+25% shot damage for 40 seconds." },
    { id: "lampoil", name: "Lamp Oil", kind: "buff", glyph: "flask", tint: "#ffd27a", max: 5, level: 6, recipe: { fiber: 1, pearl: 1 }, seconds: 30, radius: 520, text: "Shows what is down within 520 for 30 seconds." },
    { id: "treat", name: "Pal Treat", kind: "buff", glyph: "chum", tint: "#7ac88a", max: 5, level: 7, recipe: { scale: 2, pearl: 1 }, seconds: 60, boost: 0.5, text: "Your pal's skill is half as strong again for a minute." },
    { id: "ward", name: "Ward Charm", kind: "buff", glyph: "charm", tint: "#8ab4e8", max: 3, level: 8, recipe: { pearl: 2, plate: 1 }, seconds: 60, text: "Halves the next blow within a minute." },
    { id: "horn", name: "Storm Horn", kind: "tool", glyph: "horn", tint: "#d8d2c0", max: 3, level: 12, recipe: { salvage: 3, pearl: 2 }, cooldown: 45, stagger: 2.5, reach: 700, text: "Staggers a chief or boss for 2.5 seconds. 45 seconds between blasts." },
    { id: "worm", name: baits.worm.name, kind: "bait", glyph: "bait", tint: "#c97a6a", max: 99, level: 1, recipe: null, text: baits.worm.description },
    { id: "shrimp", name: baits.shrimp.name, kind: "bait", glyph: "bait", tint: "#f0a070", max: 99, level: 1, recipe: null, text: baits.shrimp.description },
    { id: "glow", name: baits.glow.name, kind: "bait", glyph: "bait", tint: "#9af0c8", max: 99, level: 1, recipe: null, text: baits.glow.description },
  ];
  const itemById = Object.fromEntries(ITEM_LIST.map((row) => [row.id, row]));
  // One second between uses of anything; eight slots on the quick wheel; ten pals at most (friends and tamed bosses).
  const USE_COOL = 1, QUICK_SLOTS = 8, PAL_SLOTS = 10;

  // Every gear level names the player level it opens at (`level`) and what it is built from.
  const gear = {
    rod: {
      name: "Angler strength", description: "Personal fishing strength increases with your level.",
      levels: [
        { name: "Reed Rod", level: 1, description: "Bread-and-butter tackle for the shelf.", cost: {} },
        { name: "Spinetip Rod", level: 2, description: "A stronger line for Mossbacks and Ribbonscales.", cost: {} },
        { name: "Glassline Rod", level: 6, description: "A weighted line for the bigger things of the kelp and the current.", cost: {} },
        { name: "Stormwire Rod", level: 14, description: "Braided sinew. Holds what bites back.", cost: {} },
        { name: "Abyssal Rod", level: 24, description: "For the things of the trench, the ice and the cinder water.", cost: {} },
      ],
    },
    sail: {
      name: "Sail", description: "Adds speed everywhere.",
      levels: [
        { name: "Windcloth Sail", level: 3, description: "Sail faster everywhere.", cost: { credits: 40, scale: 8 } },
        { name: "Stormcloth Sail", level: 12, description: "Sinew-edged cloth that holds a harder wind. Faster again.", cost: { credits: 220, fiber: 22 } },
        { name: "Skysilk Sail", level: 28, description: "Woven from deep-water thread. The fastest cloth there is.", cost: { credits: 700, fiber: 46, pearl: 10 } },
      ],
    },
    draft: {
      name: "Shallow hull", description: "Strengthens the hull.",
      levels: [{ name: "Shallow Hull", level: 4, description: "A little more hull strength.", cost: { credits: 35, scale: 6, plate: 2 } }],
    },
    keel: {
      name: "Keel", description: "Braces the little boat for the darkest water.",
      levels: [
        { name: "Braced Keel", level: 6, description: "A sturdier ship for the black water.", cost: { credits: 60, plate: 6, fiber: 3 } },
        { name: "Ironbound Keel", level: 16, description: "Shell plate over salvage iron. A much stronger hull.", cost: { credits: 300, plate: 22, salvage: 12 } },
        { name: "Leviathan Keel", level: 32, description: "Ribbed with shell and pearl. Very little breaks it.", cost: { credits: 800, plate: 40, fiber: 24, pearl: 10 } },
      ],
    },
    cannon: {
      name: "Ship's gun", description: "Press 3 for the gun and click to fire. Built from catches and pirate salvage.",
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
  // The thing under the graveyard of ships. It is never seen whole: `state.worm` is its back and its head, and this
  // is only the head, which exists as an animal while it fights.
  legacySpecies.abyssworm = {
    ...legacySpecies.knotmother, name: "The Fathomless", rarity: "Apex",
    description: "Something as long as a harbour lies coiled under the graveyard of ships. The wrecks are what it has finished with.",
    habitat: "The Graveyard of Ships", water: [], material: "pearl", amount: 16, value: 400, salvage: 120,
    size: 520, level: 40, hp: 40, plan: "eel", motion: "eel", pace: 30, worm: true,
    palette: ["#2a3340", "#0e1218", "#7f8fa0", "#d8f24a"],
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
  // Seven more, each with a body, a lair and a way of fighting of its own (see `BOSSES`). The Drowncoil and the Pale
  // Choir are retired: their rows stay so that old saves and journals load, but the sea no longer deals them.
  {
    const lord = (id, name, level, size, plan, material, palette, habitat, description) => {
      legacySpecies[id] = { ...legacySpecies.knotmother, name, rarity: "Apex", description, habitat, water: [], material, amount: 12, value: 180 + level * 6, salvage: 60 + level * 2,
        size, level, plan, motion: undefined, depth: 0.5, palette };
    };
    lord("hydra", "The Seven-Necked", 34, 320, "eel", "fiber", ["#3f6a4a", "#16281c", "#a8d08a", "#f2e24a"], "A nest of old bones in deep water",
      "Seven heads on seven necks, and the only thing they have ever agreed about is the boat.");
    lord("gravecrab", "The Reef Baron", 22, 310, "crab", "plate", ["#c8553a", "#5a1e14", "#f0b890", "#3fd0c0"], "A throne of coral in the bright shallows",
      "A crab so old that a reef has grown over its back. The fish that live up there go to war when it does.");
    lord("hearthback", "The Hearthback", 24, 340, "turtle", "plate", ["#5a7a4a", "#2a3a22", "#c8d8a0", "#ffb648"], "A small island that is not an island",
      "A turtle with a house on its shell, smoke in the chimney and a light in the window. Nobody has ever come out.");
    lord("spiralking", "The Spiral King", 36, 300, "nautilus", "pearl", ["#f0e0c8", "#8a3a22", "#ffffff", "#8fe8ff"], "A pit at the foot of the Stair",
      "A nautilus the size of a chapel. Each chamber of its shell holds older water than the last.");
    lord("lilyking", "Mod Boss LILY", 20, 260, "frog", "fiber", ["#6a9a3a", "#2a4a1a", "#d8e8a0", "#f078a0"], "A court of lily pads in the reeds",
      "The village's own swordsman. It takes the roofs, lets the cups go cold, and then crosses the water with the blade out.");
    lord("palewalker", "The Pale Walker", 32, 290, "crab", "plate", ["#eeeae0", "#9a968c", "#ffffff", "#ff6a4a"], "A field of white stakes in the shallows",
      "It stands in the shallows on legs like masts, bone-white, and turns its small head to follow the sail.");
    lord("frostwing", "The Frostwing", 42, 330, "ray", "pearl", ["#bfe8f4", "#3a6a8a", "#ffffff", "#8fe8ff"], "A nest of ice under the floes",
      "Wings of ice a ship's length each. It flies under the water the way a hawk flies over a field.");
    // Eighteen more (see `BOSSES`), which brings the lair bosses to twenty-nine and, with the worm, the great ones to thirty.
    lord("kunwhale", "Kun, the Sea That Swims", 44, 420, "whale", "pearl", ["#27405e","#0d1826","#9fc4e0","#f4e9c8"], "Leviathan bones in the open current",
      "So large that the current bends round it. When it turns, the horizon turns.");
    lord("taotiemaw", "The Hungering Face", 38, 330, "fish", "plate", ["#6a5a3a","#241c10","#c8b078","#e84a2a"], "A face cut into the wall of the Stair",
      "A bronze face with no body behind it. It has eaten everything else and is working on the sea.");
    lord("lanternwidow", "The Lantern Widow", 40, 300, "fish", "pearl", ["#1a1420","#07050a","#5a4a6a","#ffd86a"], "A dark nest lit by one swinging light",
      "One light in the dark, held out on a stalk. What holds it out has outlived everything that came to look.");
    lord("bellmother", "The Drowned Bell", 24, 320, "jelly", "fiber", ["#3a6a6a","#12282a","#a8e0d8","#f0c060"], "A bell tower drowned among the weed",
      "A bell of living glass that still tolls. Every toll goes through the hull.");
    lord("thousandeyes", "The Shoal With One Mind", 22, 300, "fish", "scale", ["#c8d8e8","#4a6a8a","#ffffff","#ffe04a"], "The drop at the edge of the reef",
      "Ten thousand small fish that have decided to be one large one, and have decided it about you.");
    lord("stormroc", "Peng of the Squall", 42, 380, "ray", "pearl", ["#3a4654","#12161c","#aab8c8","#f2f6ff"], "Under a storm that does not move on",
      "Kun leaves the water and becomes this. Its wings are the squall and it brings the squall with it.");
    lord("boneferry", "The Bone Ferry", 36, 340, "eel", "salvage", ["#d8d0b8","#5a5244","#f4eede","#7ad0c0"], "Wrecks over deep water",
      "A ferry built of what the sea kept, rowed by what it kept. It still takes passengers.");
    lord("inkempress", "The Ink Empress", 34, 330, "squid", "fiber", ["#2a1a3a","#0a0612","#8a6ab0","#f0d8ff"], "A court of weed in black water",
      "She writes in the water with eight arms, and what she writes is the end of whoever reads it.");
    lord("mirrorkoi", "The Mirror Koi", 30, 290, "fish", "scale", ["#e8eef4","#8a98a8","#ffffff","#ff9a3a"], "Still water far from any shore",
      "Every scale shows the boat, and none of them shows it sinking yet.");
    // Four from the owner's sketches (bodies: bosses3d-d.js).
    lord("wreckbearer", "The Wreckbearer", 40, 350, "robot", "salvage", ["#cfe0e6","#3a3f48","#8a6a44","#5af0e0"], "Where a ghost ship lists and never sinks",
      "A drowned giant who wades with his own ship chained to his back. The guns still fire.");
    lord("hulkclaw", "Hulkclaw", 30, 340, "crab", "plate", ["#5a3a6a","#2a2030","#8a8a90","#c8b060"], "A grounded warship that has moved since yesterday",
      "It outgrew every shell in the sea and took a man-of-war instead.");
    lord("tidepaladin", "The Tide Paladin", 18, 300, "crab", "plate", ["#3a78d0","#f0ece0","#d8b060","#e84a8a"], "A reef rock with a scallop on top, too regular",
      "A crab in full plate, kneeling under its scallop hood until something comes close enough to cut.");
    lord("lanternwarden", "The Lantern Warden", 42, 360, "crab", "plate", ["#8a9070","#3a4030","#ffb84a","#7af0a0"], "A ridge of spines on the trench floor, and lights",
      "Plates like a wall, and rows of lamps for eyes. Amber when it is calm.");
    lord("reefcolossus", "The Walking Reef", 24, 360, "crab", "plate", ["#e06a5a","#5a2a3a","#ffd0b0","#4ae0d0"], "A reef that was somewhere else yesterday",
      "A reef got up. Everything that lived on it came along, and all of it is angry.");
    lord("rimefang", "Rimefang", 40, 340, "shark", "plate", ["#dfeef6","#4a7a9a","#ffffff","#6ad8ff"], "Under the floes, where the ice is blue",
      "A shark the colour of the ice it hunts under. The floes crack ahead of it.");
    lord("xuanwu", "Xuanwu of the Vents", 42, 380, "turtle", "plate", ["#2a2a2e","#0c0c0e","#6a6a74","#ff6a2a"], "A black island among the vents",
      "A black tortoise with a serpent wound round it. The vents are where the two of them breathe.");
    lord("drownedking", "The Drowned King", 44, 330, "robot", "pearl", ["#3a5a5a","#101c1c","#9ac8c0","#f2d24a"], "A throne room with the sea for a roof",
      "He went down with his city and did not notice. He is still holding court.");
    lord("teethchoir", "The Choir of Teeth", 38, 310, "eel", "plate", ["#4a1a22","#14060a","#c86a78","#fff0e0"], "A pit that sings",
      "Many mouths on one body, and they sing. The song is the last thing a sailor hears, and it is not unkind.");
    lord("hermitcathedral", "The Hermit Cathedral", 36, 380, "crab", "plate", ["#8a8478","#2c2a26","#d8d2c4","#ffcf6a"], "Ruins on the Stair that have moved",
      "A crab that outgrew every shell and moved into a cathedral. The bells ring when it walks.");
    lord("theveil", "The Veil", 46, 400, "jelly", "fiber", ["#e8e4f0","#8a84a0","#ffffff","#c8a0ff"], "White water over the deepest trench",
      "It hangs in the water like a curtain a mile long. Nobody has seen the other side of it and said so.");
    lord("rootmother", "The Mangrove Mother", 22, 340, "squid", "fiber", ["#4a5a2a","#1a200e","#a8b878","#f078a0"], "The oldest tree in the Rootwater",
      "The first mangrove. Every root in the Rootwater is hers, and she can feel the keel on them.");
    lord("mooneel", "The Moon Eel", 32, 320, "eel", "pearl", ["#c8d4e8","#3a4a6a","#ffffff","#fff6c8"], "A pit that is bright at night",
      "It comes up when the moon does, and it is the same colour, and it is longer than the moon is wide.");
    legacySpecies.drowncoil.retired = legacySpecies.palechoir.retired = true;
  }
  for (const id of ["drowncoil", "knotmother", "palechoir", "custodian"]) legacySpecies[id].hp = Math.round(legacySpecies[id].hp * 1.5);
  // A friendly sail: a floating port. Come alongside and dock.
  legacySpecies.merchant = {
    name: "The Kettle & Shell", rarity: "Friendly",
    description: "A kitchen and tea house built on the back of an old turtle, lanterns all round the rail. It trades and feeds whoever finds it.",
    habitat: "Open water", water: [], bait: "none", material: null, amount: 0, value: 0, salvage: 0,
    companion: null, requiredRod: 9, size: 210, chance: 0, vessel: true, depth: 0, speed: 22,
  };
  // Wanderers: small friendly craft met by chance, each with one thing to offer (see `NPCS`). Never hostile, never
  // caught, and not ports.
  {
    const wanderer = (id, npc, name, size, speed, description) => {
      legacySpecies[id] = { name, rarity: "Friendly", description, habitat: "Open water", water: [], bait: "none", material: null, amount: 0, value: 0, salvage: 0,
        companion: null, requiredRod: 9, size, chance: 0, vessel: true, npc, depth: 0, speed };
    };
    wanderer("rivalangler", "angler", "The Rival Angler", 72, 30, "A patched skiff with six rods over the side and somebody under a wide hat who has never once lost a wager, to hear them tell it.");
    wanderer("mapmaker", "mapmaker", "The Mapmaker's Punt", 88, 18, "A flat punt under a paper canopy, every inch of it pinned with charts. The ink is still wet on most of them.");
    wanderer("ferryman", "ferryman", "The Shrine Ferry", 104, 14, "A narrow ferry with a small shrine built on the stern and one lamp that is never let go out. It carries no one.");
    wanderer("tinker", "tinker", "The Tinker's Barge", 96, 20, "A barge of pots, springs and gun parts that rattles from one horizon to the other. Something on it is always on fire, a little.");
    wanderer("castaway", "castaway", "A Castaway's Raft", 46, 4, "Four barrels, a door and a shirt on a stick. Whoever is on it has been waving for a long time.");
  }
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
    const likes = { fish: "worm", shark: "shrimp", eel: "shrimp", ray: "worm", crab: "worm", jelly: "glow", newt: "glow", nautilus: "glow", urchin: "none", clam: "glow", turtle: "shrimp" };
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
    // The old snappers of the swamps and the root water: broad, ridged, green with their own moss.
    add("miresnapper", "Mire Snapper", "turtle", "marsh", 172, "U", "plate", 3, 58, ["#4e5a34", "#232a18", "#9a9460", "#5c8a3a"], { spiky: true, moss: true, fierce: 1 }, "A mossed stone on the bottom of the mere, until the stone opens its mouth.");
    add("mossjaw", "Old Mossjaw", "turtle", "mangrove", 238, "R", "plate", 3, 96, ["#46502e", "#1a2014", "#a89a68", "#6f9a42"], { spiky: true, moss: true, fierce: 2 }, "So long among the roots that the roots have taken it for one of their own. It has not.");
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
  // Keep the two shipped curves for converting existing voyages, including progress inside a level.
  const MAX_LEVEL = 50, XP_CURVE = 3;
  const originalXp = level => { const n = level - 1; return Math.round(14*n*n + .6*n*n*n); };
  const secondXp = level => { const n = level - 1; return Math.round(12*n + 2.6*n*(n+1) + .52*n*(n+1)*(2*n+1)/6); };
  // A first catch and its chapter reward leave room to learn a second fish. Later levels cost about 30% more.
  const xpForLevel = level => {
    const n = clamp(level, 1, MAX_LEVEL) - 1;
    return Math.round(46*n + 3.5*n*(n+1) + .68*n*(n+1)*(2*n+1)/6);
  };
  function carryXp(save) {
    const xp = Math.max(0, Number(save?.xp) || 0);
    if (!save || save.curve === XP_CURVE) return xp;
    const old = save.curve === 2 ? secondXp : originalXp;
    let level = 1;
    while (level < MAX_LEVEL && xp >= old(level + 1)) level++;
    const floor = xpForLevel(level);
    if (level === MAX_LEVEL) return floor + xp - old(level);
    const fraction = (xp - old(level)) / (old(level + 1) - old(level));
    return Math.min(xpForLevel(level + 1) - 1, floor + Math.round(fraction * (xpForLevel(level + 1) - floor)));
  }
  const levelFor = (xp) => { let level = 1; while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++; return level; };
  // One companion at a time.
  const FLEET_MAX = 1;
  const HARPOON_LEVEL = 5, HARPOON_COOLDOWN = 1.6, HARPOON_REACH = 300;
  // The harpoon ladder: twelve irons forged one after the other at any port. Each throws further and every pull on the
  // rope counts for more (the models and their throws are in tackle3d.js under the same ids).
  const HARPOONS = [
    ["h1", "Driftwood Iron", 5, 300, 1.0, {}],
    ["h2", "Whaler's Lance", 8, 320, 1.07, { credits: 90, scale: 10 }],
    ["h3", "Twinbarb", 11, 340, 1.14, { credits: 160, scale: 16, fiber: 6 }],
    ["h4", "Bone Gaff", 14, 360, 1.21, { credits: 260, fiber: 14 }],
    ["h5", "Reef Trident", 18, 380, 1.28, { credits: 380, fiber: 20, pearl: 3 }],
    ["h6", "Sawbill", 22, 400, 1.35, { credits: 520, scale: 30, pearl: 5 }],
    ["h7", "Tidefork", 26, 420, 1.42, { credits: 700, fiber: 30, pearl: 7 }],
    ["h8", "Stormpike", 30, 440, 1.5, { credits: 900, scale: 40, pearl: 9 }],
    ["h9", "Clawspear", 34, 460, 1.58, { credits: 1150, fiber: 40, pearl: 11 }],
    ["h10", "Finblade Glaive", 38, 480, 1.66, { credits: 1450, scale: 50, pearl: 14 }],
    ["h11", "Abyss Lantern", 42, 500, 1.73, { credits: 1800, fiber: 55, pearl: 17 }],
    ["h12", "Leviathan Trident", 46, 520, 1.8, { credits: 2300, fiber: 60, pearl: 22 }],
  ].map(([id, name, level, reach, pull, cost], tier) => ({ id, name, level, reach, pull, cost, tier: tier + 1 }));
  const harpoonById = Object.fromEntries(HARPOONS.map((h) => [h.id, h]));
  // ---- hand weapons ----------------------------------------------------------------------------------------------
  // Forty things the angler carries, each built from one animal (it has to have been caught) and the usual materials.
  // With one in hand, the gun tool fires it; a boat that has been up-gunned fires its own cannon along with it.
  // The class sets how it shoots: reload seconds, range, blast, shots at once, spread, speed, share of a boat's fire.
  const ARM_CLASS = {
    blaster:  { label: "Arm cannon", how: "Slows enemies for three seconds.", reload: 1.5, range: 300, blast: 38, shots: 1, spread: 0, speed: 330, share: 0.85, recoil: 1 },
    launcher: { label: "Launcher", how: "Bursts on impact and hits nearby enemies.",   reload: 2.1, range: 420, blast: 54, shots: 1, spread: 0, speed: 260, share: 0.95, recoil: 0.9 },
    bow:      { label: "Bow", how: "Deals extra damage at long range.",        reload: 0.9, range: 390, blast: 12, shots: 1, spread: 0, speed: 560, share: 0.7,  recoil: 0.3 },
    knuckle:  { label: "Gauntlets", how: "Heavy close punch pushes both sides back.",  reload: 0.85, range: 155, blast: 24, shots: 1, spread: 0.12, speed: 420, share: 0.95, recoil: 0.6 },
    rifle:    { label: "Long gun", how: "Pierces one enemy to hit a second.",   reload: 1.15, range: 500, blast: 8, shots: 1, spread: 0, speed: 700, share: 0.75, recoil: 0.7, pierce: 1 },
  };
  const ARMS = [["reedpop","Reed Popper","launcher","2","reeffry","#9ab86a","#e8ffb0","pop"],["silverneedle","Silver Needle","rifle","3","silversprig","#c8d4dc","#f4faff","spark"],["bellbow","Bellmidge Bow","bow","3","bellmidge","#8ab8d8","#bfe8ff","bubble"],["pebblefist","Pebble Knuckles","knuckle","4","pebbleback","#9a9284","#ffd890","quake"],["chalkcannon","Chalk Mortar","blaster","4","chalkstar","#e8e0d0","#fff6e0","dust"],["shellsling","Crown Clam Slinger","launcher","5","crownclam","#e6b8a0","#ffe0d0","pop"],["flintrifle","Flintjaw Longrifle","rifle","5","flintjaw","#8a7a68","#ffb060","spark"],["copperbow","Copper Kite Bow","bow","6","copperkite","#c87840","#ffa850","spark"],["crabfist","Sandfiddler Gauntlets","knuckle","6","sandfiddler","#d8603a","#ff8a4a","quake"],["rootblaster","Rootshoe Blaster","blaster","7","rootshoe","#6a8a4a","#c8ff80","spore"],["thumperpipe","Thumper Pipe","launcher","7","thumper","#e86a5a","#ff9a80","shock"],["needlegun","Needle-eel Repeater","rifle","8","needleeel","#4a8a8a","#80ffe8","spark"],["lanternbow","Lantern Frog Bow","bow","8","lanternfrog","#4a9a5a","#d8ff6a","glow"],["snapfist","Snapjaw Maulers","knuckle","11","snapjaw","#5a6a3a","#e0ff90","quake"],["inkblaster","Inkveil Hose","blaster","11","inkveil","#3a2a5a","#b080ff","ink"],["urchinlauncher","Urchin Thrower","launcher","12","drifturchin","#5a3a6a","#e070ff","spines"],["spearrifle","Sailspear Lance-Gun","rifle","12","sailspear","#2a5aa8","#70b8ff","water"],["whiskerbow","Whisker King Greatbow","bow","13","whiskerking","#a8884a","#ffe070","water"],["stiltfist","Stiltcrab Pistons","knuckle","13","stiltcrab","#b84a6a","#ff80a0","shock"],["tombblaster","Tombshell Cannon","blaster","14","tombshell","#7a7468","#a8ffe0","quake"],["moonlauncher","Moonmason Launcher","launcher","14","moonmason","#6a78a8","#cfe0ff","frost"],["emberrifle","Emberclown Carbine","rifle","16","emberclown","#e86a20","#ff7a20","fire"],["ashbow","Ash Ray Recurve","bow","16","ashray","#4a4448","#ff6a30","fire"],["ventfist","Vent Crab Furnace Fists","knuckle","17","ventcrab","#8a2a1a","#ffa020","fire"],["kilnblaster","Kilnbell Furnace Cannon","blaster","18","kilnbell","#c84a1a","#ffc040","fire"],["gulperlauncher","Gulper Maw Launcher","launcher","22","gulper","#2a2a44","#9a6aff","void"],["hammerrifle","Hammerhead Breacher","rifle","23","hammerhead","#7a7a6a","#e0f0ff","shock"],["narwhalbow","Narwhal Tusk Bow","bow","23","narwhal","#e8e0cc","#a8e8ff","frost"],["crocfist","Rootcroc Jaws","knuckle","24","rootcroc","#3a5a2a","#b8ff60","spore"],["frostblaster","Frost King Carapace Cannon","blaster","25","frostking","#8ac8e8","#dff6ff","frost"],["whalelauncher","Snow Whale Bombard","launcher","28","snowwhale","#dfe8f0","#c0e8ff","frost"],["glowrifle","Glow Shark Rail","rifle","30","glowshark","#1a3a44","#60ffd8","glow"],["deepbow","Deep Arm Bow","bow","34","deeparm","#6a2a4a","#ff60b0","ink"],["sleeperfist","Sleeper Shark Breakers","knuckle","38","sleepershark","#5a5a50","#c8ffe8","quake"],["obsidianblaster","Obsidian Maw Cannon","blaster","38","obsidianshark","#1a1a22","#ff5a2a","fire"],["ribbonlauncher","Ribbon King Serpent Launcher","launcher","40","ribbonking","#1a6a6a","#50ffc0","void"],["slagrifle","Slag Eel Lance","rifle","40","slageel","#3a1e1a","#ffb030","fire"],["kunbow","Kun Greatbow","bow","42","kun","#3a5a9a","#90c0ff","water"],["soundingfist","Sounding Fists","knuckle","44","soundingwhale","#2a4a6a","#a0f0ff","shock"],["leviathancannon","Leviathan Heart Cannon","blaster","46","velvetmaw","#5a1a3a","#ff4a7a","void"]].map(([id, name, cls, level, from, color, shot, effect]) => {
    level = Number(level);
    const cost = { credits: 30 + level * level * 2, scale: 4 + level };
    if (level >= 7) cost.fiber = Math.round(level * 0.8);
    if (level >= 11) cost.plate = Math.round(level * 0.6);
    if (level >= 16) cost.pearl = Math.round(level / 4);
    return { id, name, cls, level, from, color, shot, effect, cost, how: ARM_CLASS[cls].how };
  });
  // The one firearm nobody builds: it comes out of a Tyrant's chest, once in two thousand.
  ARMS.push({ id: "tyrantsmirk", name: "The Tyrant's Smirk", cls: "rifle", tier: 1, parent: "", level: 1, from: "reeffry", color: "#b8321c", shot: "#ff8a1a", effect: "flame",
    element: "", cost: {}, secret: true, how: "Spits fire darts and poisons what they hit." });
  const SMIRK = { reload: 0.09, range: 480, blast: 12, shots: 1, spread: 0.09, speed: 1150, recoil: 0.2, pierce: 0 };
  const armById = Object.fromEntries(ARMS.map((a) => [a.id, a]));
  const LAMPS = 30;
  function lampFigure(base) {
    const jit = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    let x = Math.cos(base) * 1500, y = Math.sin(base) * 1500;
    return Array.from({ length: LAMPS }, (_, i) => {
      if (i) {
        // (Long reaches, sharp kinks and a few short huddles, always working outward.)
        const turn = Math.sin(i * 0.47) * 1.15 + (jit(i, 1) - 0.5) * 1.1, step = jit(i, 2) < 0.25 ? 300 + jit(i, 3) * 160 : 520 + jit(i, 3) * 560;
        x += Math.cos(base + turn) * step; y += Math.sin(base + turn) * step;
      }
      return [x, y];
    });
  }
  const tasks = {
    catch: { title: "Land fish", hint: "Use the rod in fishing grounds. Nets and harpoons count too.", material: "scale" },
    variety: { title: "Land different species", hint: "Each species counts once for this task. Try a different stretch of water.", material: "fiber" },
    sell: { title: "Sell a catch", hint: "Dock with E, then open Trade. You keep the materials.", material: "fiber" },
    raise: { title: "Raise a find", hint: "Hold E over a glint or cast the rod onto it.", material: "pearl" },
    net: { title: "Net small fish", hint: "Click a school of small fish with the rod for an automatic net cast.", material: "scale" },
    haul: { title: "Harpoon a catch", hint: "Press 2 near a turtle or heavy fish. Tap Space on each beat.", material: "plate" },
    sink: { title: "Sink raiders", hint: "Press 3 to fire at hostile ships in pirate waters.", material: "salvage" },
  };
  const taskName = q => q.species ? "Catch " + species[q.species].name : tasks[q.kind].title;
  // ---- the lamps: one thing to do next, always, from the first cast to the last ------------------------------------
  // Five chapters. Each step says what to do, how far along it is, and what it pays; the next one opens as it closes.
  const CHAPTERS = [
    { name: "The Lamp Gutters", line: "Your lamp is failing, and something under the home water has noticed." },
    { name: "The Keepers", line: "Each sea had a lamp, and each lamp held something asleep." },
    { name: "The Drowned City", line: "They built high, and the water came higher." },
    { name: "The Long Dark", line: "Below the trench nothing has seen a lamp in a hundred years." },
    { name: "What the Lamps Held", line: "One light left to carry, and one thing left awake." },
  ];
  const count = (o) => Object.keys(o || {}).length;
  const bosses = (s) => s.lamps, tier = (id) => Number(String(id).slice(1)) || 1;
  // [chapter, what to do, where the player stands, how much is wanted, how to do it]
  const STORY = [
    [0, "Land your first catch", (s) => s.catches, 1, "Cast into the water. Click when the float dives, then follow the ring."],
    [0, "Catch three kinds of animal", (s) => count(s.caught), 3, "Try the shallows by Mosslight. Each new species gives bonus XP."],
    [0, "Reach level 3 to unlock the net", (s) => s.level, 3, "Catch fish and finish tasks. The rod nets small schools automatically."],
    [0, "Winch something up from the bed", (s) => s.raised, 1, "Stop over a glint and hold E."],
    [0, "Build your first hunter's weapon", (s) => s.arms.length, 1, "Catch Reef Fry, then spend 38 crowns and 6 scales at Hunter’s weapons."],
    [1, "Defeat the first lamp keeper", bosses, 1, "Follow the star to the level 4 keeper. Press 3 to fire and steer clear of red water."],
    [1, "Bring in a heavy one with the harpoon", (s) => s.story.haul, 1, "At level 5 press 2, aim at a turtle and tap Space on each pull."],
    [1, "Forge a better harpoon", (s) => tier(s.harpoonId), 2, "At level 8, dock and press H with 90 crowns and 10 scales."],
    [1, "Reach level 10", (s) => s.level, 10, "Fish near your level. Press M to check the waters you’ve explored."],
    [1, "Take a bigger hull", (s) => count(s.boats), 2, "Shipwright, at any port."],
    [1, "Sink three raiders", (s) => s.raiders, 3, "Press 3 for the gun. Look for pirate crews beyond the near seas."],
    [1, "Carry three hunter's weapons", (s) => s.arms.length, 3, "Great beasts each fear one element."],
    [1, "Relight three lamps", bosses, 3, "Each lit lamp shows the next star."],
    [1, "Reach level 25", (s) => s.level, 25, "Errands and tasks pay well."],
    [2, "Catch forty kinds of animal", (s) => count(s.caught), 40, "New seas hold new kinds."],
    [2, "Climb a weapon family to its fourth rung", (s) => Math.max(0, ...s.arms.map((id) => armById[id]?.tier || 0)), 4, "Each rung is built on the last."],
    [2, "Relight six lamps", bosses, 6, "The Drowned City lies along the trench."],
    [2, "Reach level 35", (s) => s.level, 35, "The deep pays for courage."],
    [3, "Forge the eighth harpoon", (s) => tier(s.harpoonId), 8, "Heavier iron, fewer throws."],
    [3, "Relight ten lamps", bosses, 10, "Strike their weakness."],
    [3, "Reach level 45", (s) => s.level, 45, "Almost there."],
    [4, "Reach level 50", (s) => s.level, 50, "The last hull waits."],
    [4, "Relight fourteen lamps", bosses, 14, "Half the dark is left."],
    [4, "Relight twenty-two lamps", bosses, 22, "The far seas hold the last of them."],
    [4, "Relight all thirty lamps", bosses, 30, "Then the water is quiet again."],
  ].map(([chapter, text, at, need, hint], i) => ({ chapter, text, at, need, hint, pay: { credits: 25 + i * i * 4, xp: 15 + Math.round(i * i * 1.2), scale: 2 + Math.floor(i / 2) } }));
  // Five families, eight rungs each: a weapon is built on the one below it. Four elements, and every great beast
  // gives way to one of them.
  const ELEMENTS = ["fire", "frost", "shock", "void"];
  const ELEMENT_OF = { fire: "fire", frost: "frost", shock: "shock", spark: "shock", void: "void", ink: "void" };
  for (const cls of Object.keys(ARM_CLASS)) {
    const line = ARMS.filter((a) => a.cls === cls).sort((a, b) => a.level - b.level);
    line.forEach((a, i) => { a.tier = i + 1; a.parent = i ? line[i - 1].id : ""; a.element = ELEMENT_OF[a.effect] || ""; });
  }
  const weaknessOf = (id) => ELEMENTS[[...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % ELEMENTS.length];
  // Turtles and big fish are harpoon work: a line will not lift them.
  const heavy = (data) => !data.boss && !data.hostile && !data.vessel && (data.plan === "turtle" || data.motion === "turtle" || data.size >= 140);
  const NET_LEVEL = 3, NET_COOLDOWN = 2.5, NET_REACH = 170, NET_RADIUS = 55;
  // ---- the harpoon haul ---------------------------------------------------------------------------------------------
  // The iron holds in a heavy animal and the animal runs with the boat in tow (`state.haul`). More irons wear it
  // down; the boat sailed against the pull slows it and doubles every iron, at the cost of the rope.
  //   HAUL_COOL      seconds between irons
  //   HAUL_ROPE      how far ahead of the boat the animal is held
  //   HAUL_OPEN      seconds after a sprint ends in which an iron is a crit
  //   HAUL_YANK      seconds a dash against the pull stops it for
  //   HAUL_SLOW      share of the drag taken off by sailing squarely against it
  //   HAUL_PHASES    what each phase does: share of its top drag, rope strain a second while the boat pulls against
  //                  it, and how fast pulling against it wears its wind
  const HAUL_COOL = 0.45, HAUL_ROPE = 230, HAUL_OPEN = 0.55, HAUL_YANK = 1, HAUL_CRIT = 2, HAUL_AGAINST = 2, HAUL_SLOW = 0.6, HAUL_SAIL = 0.75;
  const HAUL_MASH = 4;
  // Every lair has its keeper (the worm keeps to its graveyard). A set piece with nothing in it read as broken.
  const LAIR_HOLDS = { has: (id) => id !== "abyssworm" };
  // The gun's three ways of firing (owner's rule). With the gun in hand it aims and fires by itself; the arrow keys pick:
  //   blast   a wide burst, shorter range, less damage     single  one heavy aimed shot, the most damage a shot
  //   burst   quick light shots for steady middling damage
  const GUN_MODES = { blast: { name: "Blast", range: 0.6, damage: 0.62, blast: 2.3, reload: 1.35 }, single: { name: "Single", range: 1.12, damage: 1.5, blast: 0.8, reload: 1.6, one: true },
    burst: { name: "Burst", range: 0.9, damage: 0.55, blast: 0.7, reload: 0.5 } };
  const GUN_MODE_ORDER = ["blast", "single", "burst"];
  // Eggs (owner's rule): found afloat in shallow or cinder water, taken with the net, kept with the pals, hatched on a
  // real-time clock. Six tiers; the share is how often each is dealt; the two highest are eggs of the bosses.
  const EGG_TIERS = [
    { id: "common", name: "Common", share: 75, minutes: 5, color: "#d9e2d2" }, { id: "rare", name: "Rare", share: 25, minutes: 20, color: "#5fb0ff" },
    { id: "epic", name: "Epic", share: 5, minutes: 60, color: "#b477ff" }, { id: "alpha", name: "Alpha", share: 1, minutes: 120, color: "#ff6a4a" },
    { id: "legendary", name: "Legendary", share: 0.8, minutes: 240, color: "#ffc94a" }, { id: "god", name: "God", share: 0.2, minutes: 480, color: "#fff6d8" }];
  const EGG_HOLD = 8, EGG_SITES = 2, EGG_EVERY = [50, 110], EGG_RICH = { volcano: 4, reef: 1.6, shoal: 1.6 };
  // The ladder: the rungs a player climbs toward, so there is always a next thing in sight (level, what it brings).
  const LADDER = [[2, "Angler rank 2 · Reed Popper"], [3, "Fishing net"], [4, "Second gun"], [5, "Harpoon"], [6, "Angler rank 3"], [8, "Third gun"], [10, "Hunt near-sea bosses"],
    [13, "Fourth gun"], [14, "Angler rank 4"], [19, "Fifth gun · fires while you fish"], [24, "Angler rank 5"], [25, "Second bosses · middle seas"], [26, "Sixth gun"],
    [35, "Third bosses · far seas"], [45, "Last gun"], [50, "The last bosses"]];
  const nextRung = (level) => { const r = LADDER.find((rung) => rung[0] > level); return r ? { level: r[0], text: r[1] } : null; };
  const HAUL_EASE = 0.3, HAUL_SLACK = 0.06, HAUL_DIVE = 0.25, HAUL_SIZE = 70;
  const HAUL_PHASES = {
    surge: { drag: 1, strain: 0.26, wear: 1.5 },
    tire: { drag: 0.3, strain: 0.07, wear: 1 },
    dive: { drag: 0.65, strain: 0.16, wear: 0.5 },
    stun: { drag: 0, strain: 0.03, wear: 1 },
    ram: { drag: 0, strain: 0.03, wear: 0 },
  };
  // One iron from a boat of this level with this gun tier, before the level rule and what the boat is doing.
  const haulIron = (level, tier) => (8 + 2 * level) * (1 + 0.05 * (tier - 1));
  // How many plain irons it takes: by its size, half as many again for a legend, a third more for an alpha.
  const haulIrons = (data, item) => clamp(30 + (item?.size || data.size) / 8, 36, 80) * (data.legend ? 1.5 : data.rare ? 1.15 : 1) * (item?.age === "alpha" ? 1.3 : item?.age === "baby" ? 0.6 : 1);
  // Its top drag, units a second: by size and by how far it is above the boat's level.
  const haulDrag = (data, item, gap) => clamp(60 + (item?.size || data.size) * 0.18 + Math.min(10, gap) * 4, 60, 140);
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
    linebiter: { name: "Line biter", icon: "rod", stat: "reel", value: 0.25, text: (v) => "+" + Math.round(v * 32) + "% wider rod timing window" },
    luckyschool: { name: "Lucky school", icon: "luck", stat: "luck", value: 0.08, text: (v) => "+" + Math.round(v * 50) + "% wider rod timing window" },
    slipstream: { name: "Slipstream", icon: "sail", stat: "speed", value: 0.1, text: (v) => "+" + pct(v) + "% boat speed" },
    lantern: { name: "Lantern", icon: "eye", stat: "sight", value: 0.5, text: (v) => "Legends are spotted from " + pct(v) + "% further away" },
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
    // A tamed boss: the pet itself, or "pet:<id>" (looked up in the world made last). See `petSkill`.
    if (id && typeof id === "object") return petSkill(id);
    if (typeof id === "string" && id.startsWith("pet:")) {
      const pet = latestWorld?.state.pets.find((one) => one.id === id.slice(4));
      return pet ? petSkill(pet) : null;
    }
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

  // ---- orders: what the companion is told to do ----------------------------------------------------------------
  // `state.order`. `assist` multiplies the wait between its darts at a boss (0: it does not dart), `guards` is how
  // many blows it takes for the boat in one fight and `guardOdds` the chance that it is in the way of any given one.
  const ORDERS = {
    follow: { name: "Follow", icon: "sail", assist: 1, guards: 1, guardOdds: 1,
      text: "Keeps station off the quarter. In a boss fight it darts in about every five seconds and takes the first blow for the boat." },
    hunt: { name: "Hunt", icon: "rod", assist: 0.75, guards: 1, guardOdds: 0.4, range: 260, luck: 0.12,
      text: "Ranges out to the nearest animal that is up and worries it: +6% wider rod timing window. Against a boss it darts a third more often, but is in the way of a blow only two times in five." },
    guard: { name: "Guard", icon: "shield", assist: 1.7, guards: 2, guardOdds: 1,
      text: "Stays tight to the hull. Takes two blows a fight for the boat, and darts at a boss far less often." },
    stay: { name: "Stay", icon: "anchor", assist: 0, guards: 0, guardOdds: 0, leash: 700,
      text: "Holds where it is until called. It neither darts nor guards, and comes after the boat by itself once it is 700 away." },
  };
  const ORDER_NAMES = Object.keys(ORDERS);

  // ---- tamed bosses --------------------------------------------------------------------------------------------
  // A boss that has just gone down can, now and then, be talked round (`interact("tame")` while the chests are up).
  // What comes of it is a small one of its kind: `{ id, boss, name, seed, size, nature, traits, style }`, every part
  // of it rolled from `seed` by `petOf`, so the same seed is always the same animal (and the renderer can grow its
  // body from the same number). As the companion it brings what its style, nature and two traits add up to.
  //   stats   added to the boat's numbers like any other perk (see `perksOf`); a style's are scaled by size
  //   assist  multiplies what one dart at a boss takes off it      pace   multiplies the wait between darts
  //   guards  blows more that it takes for the boat in a fight     daze   chance that a dart leaves the boss dazed
  const PET_STYLES = {
    brawler: { name: "Brawler", icon: "gun", stats: { damage: 0.12 }, assist: 1.5,
      text: "Fights with its whole body: its darts at a boss hit half as hard again, and the gun crew take heart (+12% shot damage)." },
    warden: { name: "Warden", icon: "shield", stats: { armor: 0.08, hullPct: 0.08 }, guards: 1,
      text: "Puts itself between the boat and harm: one blow more taken for the boat in every boss fight, +8% hull, 8% off every blow." },
    radiant: { name: "Radiant", icon: "luck", stats: { luck: 0.04 }, text: "It still glows. A little luck goes wherever it does (+4% catch luck)." },
    trickster: { name: "Trickster", icon: "luck", stats: { luck: 0.08 }, daze: 0.3,
      text: "Never where it was a moment ago: +4% wider rod timing window, and three darts in ten leave a boss dazed, open to the gun for a second and a half." },
    hunter: { name: "Hunter", icon: "rod", stats: { reel: 0.3, luck: 0.05 },
      text: "Works the fish, not the fight: +12% wider rod timing window." },
  };
  const PET_NATURES = {
    bold: { name: "Bold", pace: 0.8, text: "Goes in first. Darts at a boss a quarter more often." },
    shy: { name: "Shy", pace: 1.25, stats: { quiet: 0.15 }, text: "Hangs back, so it darts less often; but wary animals let the boat 15% closer." },
    greedy: { name: "Greedy", stats: { pearl: 0.1 }, text: "Noses through every catch: about one in ten comes with a pearl." },
    loyal: { name: "Loyal", guards: 1, text: "Will not leave the hull to its fate: takes one blow more for the boat in every boss fight." },
    moody: { name: "Moody", swing: 0.6, assist: 1.1, text: "Some days it barely bothers, some days it bites twice as hard: each dart does between two fifths and nearly double." },
    playful: { name: "Playful", stats: { xp: 0.08 }, text: "Makes a game of everything. +8% experience." },
    proud: { name: "Proud", assist: 1.25, hang: 15, text: "Hits a quarter harder, and sulks for fifteen seconds instead of ten after taking a blow." },
    sleepy: { name: "Sleepy", pace: 1.3, stats: { mend: 0.2 }, text: "Dozes against the planking: darts less often, and the hull mends by 1 every 5 seconds." },
  };
  const PET_TRAITS = {
    thickhide: { name: "Thick hide", stats: { hullPct: 0.05 }, text: "+5% hull" },
    keeneye: { name: "Keen eye", stats: { sight: 0.2 }, text: "Legends are spotted from 20% further" },
    swift: { name: "Swift", stats: { speed: 0.04 }, text: "+4% boat speed" },
    strongjaw: { name: "Strong jaw", assist: 1.15, text: "Its darts hit 15% harder" },
    softfoot: { name: "Soft foot", stats: { quiet: 0.1 }, text: "Wary animals let the boat 10% closer" },
    lucky: { name: "Lucky", stats: { luck: 0.04 }, text: "+2% wider rod timing window" },
    tireless: { name: "Tireless", pace: 0.9, text: "Darts a tenth more often" },
    scarred: { name: "Scarred", stats: { armor: 0.04 }, text: "4% off every blow" },
    deepdiver: { name: "Deep diver", stats: { dig: 0.2 }, text: "The winch raises finds 20% faster" },
    bright: { name: "Bright", stats: { xp: 0.05 }, text: "+5% experience" },
    pearly: { name: "Pearly", stats: { pearl: 0.08 }, text: "About one catch in 12 comes with a pearl" },
    stormborn: { name: "Stormborn", stats: { guard: 0.15 }, text: "Storm seas and rams do 15% less harm" },
  };
  for (const table of [PET_STYLES, PET_NATURES, PET_TRAITS]) for (const [key, row] of Object.entries(table)) row.key = key;
  const PET_NAME_A = ["Mo", "Ka", "Ru", "Shi", "To", "Ne", "Ha", "Yu", "Ko", "Mi", "Bo", "Zu", "Ta", "O", "Su", "Chi"];
  const PET_NAME_B = ["ko", "ru", "mi", "ta", "chi", "bo", "na", "ri", "shi", "zu", "ma", "ki"];
  const TAME_BASE = 0.08, TAME_PER_LEVEL = 0.03, TAME_LEAST = 0.03, TAME_MOST = 0.6;
  const tameChance = (level, bossLevel) => clamp(TAME_BASE + (level - bossLevel) * TAME_PER_LEVEL, TAME_LEAST, TAME_MOST);
  // The animal a seed makes. `boss` is any boss id; `id`, if given, is kept (a saved one keeps its own).
  function petOf(boss, seed, id) {
    if (!Object.hasOwn(species, boss) || !species[boss].boss || !Number.isFinite(seed)) return null;
    seed = seed >>> 0;
    const roll = (n) => hash(n * 17 + 3, n * 29 - 11, seed);
    const pickOf = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
    const traits = Object.keys(PET_TRAITS), first = pickOf(traits, roll(4));
    return {
      id: typeof id === "string" && id ? id : boss + "-" + seed.toString(36), boss,
      name: pickOf(PET_NAME_A, roll(6)) + pickOf(PET_NAME_B, roll(7)), seed,
      size: Math.round((0.6 + roll(1) * 0.8) * 100) / 100,
      nature: pickOf(Object.keys(PET_NATURES), roll(2)),
      traits: [first, pickOf(traits.filter((key) => key !== first), roll(5))],
      style: pickOf(Object.keys(PET_STYLES).filter((key) => key !== "radiant"), roll(3)),
    };
  }
  // The great frogs' schools (the bodies are in frogengine.js). `shot` marks the ones that keep their distance.
  const FROG_BREEDS = {
    sensei: { name: "Old Warts", school: "Staff", hp: 3, cry: "Staff whack!" }, ronin: { name: "Pond Ronin", school: "Katana", hp: 2, cry: "Katana slash!" },
    nunchaku: { name: "Blue Lightning", school: "Nunchaku", hp: 2, cry: "Nunchaku to the hull!" }, shadow: { name: "Red Eye", school: "Twin sai", hp: 2, cry: "Sai jab!" },
    dumpling: { name: "Dumpling", school: "Belly bump", hp: 2, cry: "Belly bump!" }, ironbelly: { name: "Iron Belly", school: "Iron palm", hp: 3, cry: "Iron palm!" },
    brute: { name: "Big Mouth", school: "Meteor hammer", hp: 3, cry: "Meteor hammer!" }, teamaster: { name: "Madam Fan", school: "Iron fan", hp: 2, cry: "Fan slap!" },
    gunslinger: { name: "Six Pads", school: "Pistols", hp: 2, shot: "bullet", cry: "Pew!" }, bomber: { name: "Boom Toad", school: "Grenades", hp: 2, shot: "grenade", cry: "Boom!" },
    spearman: { name: "Reed Spear", school: "Spear", hp: 2, shot: "spear", cry: "Spear!" }, archer: { name: "Lily Archer", school: "Bow", hp: 2, shot: "arrow", cry: "Arrow!" },
    shades: { name: "Slick", school: "Kung fu", hp: 2, cry: "Too slow!" }, inked: { name: "Tattoo Tam", school: "Twin sai", hp: 3, cry: "Sai jab!" },
    punk: { name: "Spike", school: "Nunchaku", hp: 2, cry: "Hi-yah!" }, grinner: { name: "Chuckles", school: "Belly bump", hp: 3, cry: "Hehehe, bump!" }, sunny: { name: "Lucky Fatso", school: "Iron fan", hp: 3, cry: "Fan slap!" },
    elder: { name: "Master Moss", school: "Iron palm", hp: 3, cry: "Too young!" }, nightjar: { name: "Nightjar", school: "Twin sai", hp: 2, cry: "From the shadows!" },
    scald: { name: "Scald", school: "Meteor hammer", hp: 3, cry: "Meteor hammer!" }, plum: { name: "Miss Plum", school: "Spear", hp: 2, shot: "spear", cry: "Spear!" }, oldshell: { name: "Old Shell", school: "Staff", hp: 3, cry: "Staff whack!" },
  };
  // What each sends over: how it flies, how wide it hurts, how much of the hull.
  const FROG_SHOTS = { shuriken: { speed: 480, arc: 6, radius: 22, hurt: 0.02 }, bullet: { speed: 430, arc: 0, radius: 22, hurt: 0.02 }, arrow: { speed: 360, arc: 30, radius: 24, hurt: 0.02 }, spear: { speed: 310, arc: 45, radius: 28, hurt: 0.03 }, grenade: { speed: 0, arc: 110, radius: 52, hurt: 0.05, time: 1.45 } };
  const FROG_PAL_NAMES = ["Sir Croaks", "Ribbit Lee", "Master Plop", "Gulp", "Wartson", "Little Bao", "Puddles", "Drunken Boot", "Jumpy Chan", "Mochi", "Grumbles", "Lil Smirk", "Pond Uncle", "Toadally", "Bonk", "Sticky Fingers"];
  const frogBreedOf = (seed) => Object.keys(FROG_BREEDS)[Math.floor(hash(seed % 9973, (seed >>> 13) % 9967, 4417) * Object.keys(FROG_BREEDS).length) % Object.keys(FROG_BREEDS).length];
  // A frog won over, kept with the other pals. `boss` is only what the rest of the code looks up for its numbers.
  function frogPet(frog, id) {
    if (!frog || !FROG_BREEDS[frog.breed] || !Number.isFinite(frog.seed)) return null;
    const seed = frog.seed >>> 0;
    const roll = (n) => hash(n * 17 + 3, n * 29 - 11, seed);
    const pickOf = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
    const traits = Object.keys(PET_TRAITS), first = pickOf(traits, roll(4));
    return {
      id: typeof id === "string" && id ? id : "frog-" + seed.toString(36), boss: "lanternfrog",
      frog: { breed: frog.breed, seed, size: clamp(Number(frog.size) || 30, 20, 50), fancy: Boolean(frog.fancy) },
      name: pickOf(FROG_PAL_NAMES, roll(6)), seed, size: 1,
      nature: pickOf(Object.keys(PET_NATURES), roll(2)),
      traits: [first, pickOf(traits.filter((key) => key !== first), roll(5))],
      style: pickOf(Object.keys(PET_STYLES).filter((key) => key !== "radiant"), roll(3)),
    };
  }
  // A radiant animal that was landed (see `maintainRadiant`): that one individual, kept as a pal. It lives with the
  // tamed bosses in `state.pets` (so "pet:<id>" works everywhere), with `radiant: true`, its `species` (also in
  // `boss`, which is where the rest of the code looks for what to draw), a `level`, and the species' own companion
  // skill at RADIANT_SKILL times its strength on top of a nature and two traits.
  const RADIANT_SKILL = 1.5;
  const RADIANT_EVERY = [540, 840], RADIANT_FIRST = 180, RADIANT_RING = [380, 620], RADIANT_SECONDS = 100, RADIANT_NEAR = 300, RADIANT_UP = 0.42,
  RADIANT_WARY = 60, RADIANT_PACE = 0.45, RADIANT_BEATS = 4, RADIANT_PAY = 5, RADIANT_XP = 60, RADIANT_GLIMMER = 3;
  function radiantPet(id, seed, level, key) {
    const data = Object.hasOwn(species, id) ? species[id] : null;
    if (!data || data.boss || data.hostile || data.vessel || data.machine || !Number.isFinite(seed)) return null;
    seed = seed >>> 0;
    const roll = (n) => hash(n * 17 + 3, n * 29 - 11, seed);
    const pickOf = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
    const traits = Object.keys(PET_TRAITS), first = pickOf(traits, roll(4));
    return {
      id: typeof key === "string" && key ? key : "radiant-" + id + "-" + seed.toString(36), boss: id, species: id, radiant: true,
      name: pickOf(PET_NAME_A, roll(6)) + pickOf(PET_NAME_B, roll(7)), seed, level: clamp(Math.round(Number(level) || data.level || 1), 1, 60),
      size: 1, nature: pickOf(Object.keys(PET_NATURES), roll(2)), traits: [first, pickOf(traits.filter((one) => one !== first), roll(5))], style: "radiant",
    };
  }
  // What a pet is good for, with everything it has added up. A big one's style counts for more (x0.8 at size 0.6,
  // x1.2 at 1.4); no pet's dart is ever worth more than `PET_ASSIST_MOST` ordinary ones.
  const CHIP_GAP = 0.6, CHIP_HITS = 260;
  const PET_ASSIST = 0.009, PET_ASSIST_MOST = 1.8, ASSIST_BOSS = 0.45;
  function petSkill(pet) {
    const style = PET_STYLES[pet.style], nature = PET_NATURES[pet.nature], grown = 0.8 + 0.5 * (pet.size - 0.6);
    const parts = [style, nature, ...pet.traits.map((key) => PET_TRAITS[key])];
    const stats = {};
    parts.forEach((part, at) => { for (const [stat, value] of Object.entries(part.stats || {})) stats[stat] = Math.round(((stats[stat] || 0) + value * (at === 0 ? grown : 1)) * 1000) / 1000; });
    const times = (key) => parts.reduce((all, part) => all * (part[key] ?? 1), 1);
    // A radiant keeps what its kind is good at, half as strong again.
    let own = "";
    if (pet.radiant) {
      const base = companionSkill(pet.species);
      if (base) {
        const value = base.stat === "ward" ? Math.round(base.value * RADIANT_SKILL) : Math.round(base.value * RADIANT_SKILL * 1000) / 1000;
        stats[base.stat] = Math.round(((stats[base.stat] || 0) + value) * 1000) / 1000;
        own = skills[base.key].name + ": " + skills[base.key].text(value) + ". ";
      }
    }
    return {
      key: pet.style, name: style.name, icon: style.icon, pet: true, radiant: Boolean(pet.radiant), stat: null, value: 0, stats,
      text: own + style.text + " " + nature.name + ": " + nature.text + " " + pet.traits.map((key) => PET_TRAITS[key].name + " (" + PET_TRAITS[key].text + ")").join(", ") + ".",
      assist: Math.round(Math.min(PET_ASSIST_MOST, times("assist") * grown) * 100) / 100, pace: Math.round(times("pace") * 100) / 100,
      guards: parts.reduce((all, part) => all + (part.guards || 0), 0), daze: style.daze || 0, swing: nature.swing || 0, hang: nature.hang || 10,
    };
  }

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
    // Trophy rods contribute breach timing and luck, plus a trait from the catch.
    rung("rod", "rod-flintjaw", "Flintjaw Gaff-Rod", 5, 80, { fiber: 6 }, { flintjaw: 1 }, { reel: 0.1 }, ["#8a7a5a", "#d8d2c0"], "A reed rod with a Flintjaw's jawbone lashed on for a gaff.");
    rung("rod", "rod-tassel", "Tassel-wound Rod", 11, 200, { fiber: 14 }, { stormtassel: 1 }, { reel: 0.2, luck: 0.03 }, ["#3f5f8a", "#e8d24a"], "Wound from butt to tip with the streamers of a Stormtassel.");
    rung("rod", "rod-sailspear", "Sailspear Bill Rod", 14, 450, { fiber: 18, plate: 6 }, { sailspear: 2 }, { reel: 0.3, luck: 0.05 }, ["#2a4a6a", "#c8d8e8"], "Two Sailspear bills spliced end to end. It does not bend much.");
    rung("rod", "rod-narwhal", "Narwhal Tusk Rod", 24, 900, { fiber: 24, pearl: 4 }, { narwhal: 1 }, { reel: 0.42, luck: 0.07 }, ["#f0ece0", "#8ab8d8"], "One spiral tusk, drilled for the line.");
    rung("rod", "rod-drowncoil", "Seven-Necked Sinew Rod", 30, 1600, { fiber: 30, pearl: 8 }, { hydra: 1 }, { reel: 0.55, luck: 0.1 }, ["#2f5a3c", "#f2e24a"], "Strung with sinew from one of the Seven-Necked's necks. It pulls back by itself.");
    rung("rod", "rod-keptone", "Kept One's Whisker", 42, 2600, { pearl: 16, glimmer: 2 }, { keptone: 1 }, { reel: 0.75, luck: 0.14 }, ["#f6f4ee", "#d8241a"], "A single white whisker from behind the Pale Gate, as long as the boat.");
    // Hat: hull points and how much of every blow is turned.
    rung("hat", "hat-ribbon", "Ribbonscale Hat", 5, 80, { scale: 10 }, { ribbonscale: 1 }, { hull: 25 }, ["#4a8a8a", "#e8d8a0"], "The old straw hat, covered in Ribbonscale hide.");
    rung("hat", "hat-hawkbill", "Hawkbill Shell Hat", 12, 220, { plate: 12 }, { hawkbill: 2 }, { hull: 60, armor: 0.04 }, ["#7a5a3a", "#e8c070"], "Overlapping Hawkbill shell, brim to crown.");
    rung("hat", "hat-leatherback", "Leatherback Helm", 16, 460, { plate: 20, fiber: 10 }, { leatherback: 1, tombshell: 1 }, { hull: 110, armor: 0.08 }, ["#2f3a44", "#a8b8b0"], "Leatherback hide over a Tombshell dome. It gives, and comes back.");
    rung("hat", "hat-rootcroc", "Rootcroc Scute Hat", 24, 920, { plate: 30, fiber: 16 }, { rootcroc: 2 }, { hull: 170, armor: 0.12 }, ["#4a5a2a", "#c8b860"], "Two Rootcrocs' worth of back armour, laid like roof tiles.");
    rung("hat", "hat-hundredth", "Hundredth Watcher's Bowl", 30, 1650, { plate: 40, pearl: 6 }, { hundredth: 1 }, { hull: 250, armor: 0.16 }, ["#6f7a5c", "#ffb648"], "The stone bowl the Hundredth Watcher held, worn upside down. It is heavier than it looks.");
    rung("hat", "hat-choir", "Spiral King's Chamber", 40, 2700, { plate: 50, pearl: 14 }, { spiralking: 1 }, { hull: 360, armor: 0.22 }, ["#f0e0c8", "#8fe8ff"], "The innermost chamber of the Spiral King's shell, worn as a helm. A blow on it rings for a long time, a long way off.");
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

  // ---- spoils: what a boss leaves ------------------------------------------------------------------------------
  // Three chests come up when a boss goes down and the player opens one. Whatever is in it is drawn from that boss's
  // pool: `spoils[boss]` is a list of { id, name, text, kind, slot, rarity, weight, stats, look, boss }.
  //   relic   a worn piece that is in no forge ladder (`state.relics`, worn in the same four slots)
  //   boat    a hull that cannot be built (`HushBoats`, flagged `spoil`)
  //   gun     something fitted to the ship's gun for good (`state.gunMods`)
  //   bundle  crowns and materials
  // The chance of each rarity is fixed (half common ... one in fifty mythic) and shared evenly between the entries of
  // that rarity, so `weight` sums to 1 over a pool. Every pool has exactly one mythic entry: the best that boss has.
  const RARITY_SHARE = { common: 0.5, fine: 0.28, rare: 0.14, epic: 0.06, mythic: 0.02 };
  // Something already owned comes out of the chest as crowns and glimmer instead.
  const DUPLICATE = { common: [80, 1], fine: [150, 1], rare: [300, 2], epic: [600, 3], mythic: [1500, 6] };
  const RELIC_STYLE = { common: 7, fine: 8, rare: 9, epic: 10, mythic: 12 };
  const spoils = {}, relicById = {}, gunModById = {};
  const exclusive = (from, id, slot, name, stats, look, text) => { relicById[id] = { id, slot, name, text, stats, look, rarity: "rare", boss: null, from: null, shop: from }; };
  exclusive("mapmaker", "shop-surveyhat", "hat", "Surveyor's Brim", { sight: 0.45, xp: 0.12, hull: 90 }, ["#d9c89a", "#2f5a6a"], "Inked round the edge with soundings.");
  exclusive("mapmaker", "shop-chartcoat", "robe", "Chart-paper Coat", { speed: 0.18, dig: 0.4, armor: 0.06 }, ["#e8dcc0", "#8a3a22"], "Waxed charts, stitched. It knows the way round.");
  exclusive("ferryman", "shop-shrinemask", "mask", "Shrine Mask", { quiet: 0.35, xp: 0.15, luck: 0.08 }, ["#f4ecd8", "#c8342a"], "Carved for the lamp keeper of the ferry.");
  exclusive("ferryman", "shop-ebbrobe", "robe", "Ebb-tide Robe", { mend: 0.4, guard: 0.25, hull: 180 }, ["#24485a", "#cfe8e0"], "Heavy, damp, and very hard to get through.");
  exclusive("tyrant", "tyrant-hat", "hat", "Tyrant's Tricorn", { damage: 0.3, hull: 200, armor: 0.1 }, ["#1c1418", "#c8a13a"], "It still smells of powder.");
  exclusive("tyrant", "tyrant-mask", "mask", "Tyrant's Grin", { damage: 0.25, stealth: 0.25, xp: 0.1 }, ["#f2e8d8", "#7a1020"], "Smiling. Do not ask why.");
  exclusive("tyrant", "tyrant-robe", "robe", "Tyrant's Greatcoat", { damage: 0.35, speed: 0.15, armor: 0.1 }, ["#5a1018", "#e0b040"], "Taken. Nobody gives one of these away.");
  const unowned = (state, from) => Object.values(relicById).find((r) => r.shop === from && !state.relics.includes(r.id));
  {
    const pool = (boss, fill) => {
      const list = [];
      const put = (rarity, kind, id, name, text, extra) => list.push({ id, name, text, kind, slot: extra.slot || null, rarity, weight: 0, stats: extra.stats || {}, look: extra.look || null, boss });
      fill({
        relic: (rarity, slot, id, name, stats, colors, text) => put(rarity, "relic", id, name, text, { slot, stats, look: { style: rarity === "epic" && (slot === "hat" || slot === "mask") ? 11 : RELIC_STYLE[rarity], color: colors[0], accent: colors[1] } }),
        boat: (rarity, id) => { const hull = boats.byId[id]; put(rarity, "boat", id, hull.name, hull.blurb, { stats: { speed: hull.speed, hull: hull.hull, luck: hull.luck, guns: hull.guns, power: hull.power, quiet: hull.quiet }, look: hull.look }); },
        gun: (rarity, id, name, stats, text) => put(rarity, "gun", id, name, text, { stats }),
        bundle: (id, name, stats, text) => put("common", "bundle", id, name, text, { stats }),
      });
      for (const item of list) {
        item.weight = RARITY_SHARE[item.rarity] / list.filter((other) => other.rarity === item.rarity).length;
        if (item.kind === "relic") relicById[item.id] = { id: item.id, slot: item.slot, name: item.name, text: item.text, stats: item.stats, look: item.look, rarity: item.rarity, boss };
        if (item.kind === "gun") gunModById[item.id] = { id: item.id, name: item.name, text: item.text, stats: item.stats, rarity: item.rarity, boss };
      }
      spoils[boss] = list;
    };
    pool("hundredth", (p) => {
      p.bundle("hundredth-offerings", "Ninety-nine Offerings", { crowns: 420 }, "Coins left in the small figures' bowls, green with age.");
      p.bundle("hundredth-rubble", "Watcher's Rubble", { plate: 26, salvage: 8 }, "Cut stone and the iron pins that held it together.");
      p.bundle("hundredth-embers", "Bowl of Embers", { pearl: 6, glimmer: 2 }, "Still warm. They look like pearls until they are held to the light.");
      p.relic("fine", "hat", "relic-mosscap", "Watcher's Moss Cap", { hull: 160, mend: 0.2 }, ["#6f9a3a", "#a2a596"], "A cap of living moss from the Hundredth's shoulder. It goes on growing, and it mends what it sits on.");
      p.gun("fine", "gun-coals", "Watcher's Coals", { damage: 0.12 }, "Shot heated in the Watcher's own bowl. Every ball hits a little harder.");
      p.relic("rare", "robe", "relic-lichen", "Lichen Mantle", { speed: 0.08, damage: 0.28, armor: 0.05 }, ["#8f958a", "#ffb648"], "Grey-green and stiff as slate. The gun crew stand straighter for it.");
      p.boat("epic", "ninetyninth");
      p.relic("mythic", "mask", "relic-hundredface", "The Hundredth Face", { xp: 0.2, sight: 0.45, quiet: 0.3, armor: 0.1 }, ["#7c837b", "#ffd27a"], "The stone face itself, hollowed thin. Seen through its eyes the sea keeps few secrets.");
    });
    pool("knotmother", (p) => {
      p.bundle("knot-purse", "Swallowed Purses", { crowns: 480 }, "Everything it ever took off a deck, in one knot.");
      p.bundle("knot-ink", "Skein of Black Silk", { fiber: 30, pearl: 4 }, "What the Knotmother was knotted out of, by the armful.");
      p.bundle("knot-beak", "Beak Shards", { plate: 20, salvage: 14, glimmer: 1 }, "Hard as shell and sharp on every edge.");
      p.relic("fine", "rod", "relic-suckerrod", "Sucker-ring Rod", { reel: 0.45, luck: 0.08 }, ["#5a1e3a", "#f0a0b8"], "A rod ringed with suckers that have not let go yet.");
      p.relic("fine", "mask", "relic-inkveil", "Ink-dipped Veil", { xp: 0.1, sight: 0.3, stealth: 0.2 }, ["#1a1420", "#b44ad0"], "Black from brim to chin. Raiders look straight past it.");
      p.gun("rare", "gun-knotshot", "Knot-shot", { pierce: 1 }, "Shot bound in the Knotmother's silk. It goes through the first hull and on into the next.");
      p.boat("epic", "knotcutter");
      p.relic("mythic", "robe", "relic-eyecloak", "The Eye-Cloak", { speed: 0.18, damage: 0.55, stealth: 0.3 }, ["#3a1030", "#ffc23a"], "A cloak cut from round the one great eye. It still turns to look at whatever the gun is pointed at.");
    });
    pool("gravecrab", (p) => {
      p.bundle("baron-tithe", "The Baron's Tithe", { crowns: 380 }, "What the reef paid it to be left alone.");
      p.bundle("baron-shell", "Reef-crusted Plate", { plate: 30, scale: 20 }, "Carapace with the coral still on it.");
      p.bundle("baron-pearls", "Garden Pearls", { pearl: 5, glimmer: 2 }, "Grown in the reef on its back, in clams nobody could reach.");
      p.relic("fine", "hat", "relic-clawcap", "Baron's Claw-Cap", { hull: 150, armor: 0.08 }, ["#c8553a", "#f0b890"], "The small claw, worn like a helmet with the pincer for a crest.");
      p.gun("fine", "gun-rammer", "Baron's Rammer", { damage: 0.08, blast: 0.18 }, "A rammer made from a leg joint. The charge goes in tighter and the burst comes out wider.");
      p.relic("rare", "robe", "relic-reefcoat", "Reef-grown Coat", { speed: 0.08, damage: 0.22, dig: 0.4 }, ["#3fd0c0", "#ff9a7a"], "A coat with polyps along the hem. Whatever lies on the sea floor seems to want to come up to it.");
      p.boat("epic", "baroncarapace");
      p.relic("mythic", "hat", "relic-reefcrown", "The Reef Crown", { hull: 320, armor: 0.2, pearl: 0.2 }, ["#ff8a6a", "#3fd0c0"], "A whole living reef, the size of a hat. Small fish go on living in it, and now and then leave a pearl.");
    });
    pool("hearthback", (p) => {
      p.bundle("hearth-savings", "Savings under the Floor", { crowns: 400 }, "A tin box from under a floorboard. Whoever saved it never came back for it.");
      p.bundle("hearth-timber", "House Timber", { salvage: 24, plate: 14 }, "Good dry beams and a great many shell roof tiles.");
      p.bundle("hearth-preserves", "Shelf of Preserves", { fiber: 26, pearl: 4, glimmer: 1 }, "Jars, labelled in a neat hand, of things that glow slightly.");
      p.relic("fine", "mask", "relic-windowmask", "Window-glass Mask", { xp: 0.1, sight: 0.3, quiet: 0.15 }, ["#c8d8a0", "#ffb648"], "One pane from the lit window, in a wooden frame. Everything looks warmer through it.");
      p.gun("fine", "gun-chimney", "Chimney Mortar", { range: 0.15 }, "The chimney pot, bored out. It throws further than a gun that size ought to.");
      p.relic("rare", "hat", "relic-roofhat", "Roof-tile Hat", { hull: 200, armor: 0.12, mend: 0.15 }, ["#8a5a3a", "#5a7a4a"], "Shell tiles, moss in the joints, and a very small chimney.");
      p.boat("epic", "littlehearth");
      p.relic("mythic", "robe", "relic-hearthrobe", "The Hearth-keeper's Robe", { speed: 0.14, damage: 0.35, mend: 0.5, hullPct: 0.1 }, ["#7a3a2a", "#ffcf7a"], "It was hanging by the door, still warm. The boat it is worn aboard does not stay broken.");
    });
    pool("lilyking", (p) => {
      p.bundle("lily-tribute", "Court Tribute", { crowns: 340 }, "Bright things the frogs brought it. Mostly buttons. Some crowns.");
      p.bundle("lily-pads", "Royal Lily Fibre", { fiber: 30, scale: 16 }, "Stems as thick as rope and twice as strong.");
      p.bundle("lily-spawn", "Glass Spawn", { pearl: 4, glimmer: 2 }, "Clear beads with a light in each. They are not going to hatch.");
      p.relic("fine", "rod", "relic-tonguerod", "Tongue-line Rod", { reel: 0.35, luck: 0.08 }, ["#f078a0", "#6a9a3a"], "The line is a length of the King's tongue. It does not often miss.");
      p.gun("fine", "gun-tonguespring", "Tongue-spring Loader", { reload: 0.1 }, "A loader that snaps the next ball home the way the King took flies.");
      p.relic("rare", "mask", "relic-padshade", "Pad-shade Mask", { xp: 0.12, sight: 0.2, quiet: 0.35 }, ["#4a8a3a", "#d8e8a0"], "A green face under a green brim. From below it is one more lily pad.");
      p.boat("epic", "lilythrone");
      p.relic("mythic", "hat", "relic-lilycrown", "The Lily Crown", { hull: 240, armor: 0.14, xp: 0.15, quiet: 0.3 }, ["#5aa83a", "#f078a0"], "The pad the King wore, flower and all. It has not wilted and shows no sign of meaning to.");
    });
    pool("hydra", (p) => {
      p.bundle("hydra-hoard", "Nest Hoard", { crowns: 560 }, "Seven heads collect seven times as much.");
      p.bundle("hydra-sinew", "Neck Sinew", { fiber: 36, plate: 12 }, "Seven lengths, each as long as a mast.");
      p.bundle("hydra-teeth", "A Jaw of Teeth", { pearl: 7, salvage: 12, glimmer: 1 }, "They grow back. These ones will not.");
      p.relic("fine", "mask", "relic-secondhead", "Second-Head Mask", { xp: 0.12, sight: 0.35, quiet: 0.2 }, ["#3f6a4a", "#f2e24a"], "A face to wear over your own. Two heads see more than one.");
      p.gun("rare", "gun-breech", "Seven-Throat Breech", { reload: 0.15 }, "A breech with seven chambers that turn. The gun is ready again almost before it has spoken.");
      p.relic("rare", "hat", "relic-neckhelm", "Neck-scale Helm", { hull: 280, armor: 0.18 }, ["#2f5a3c", "#a8d08a"], "Overlapping scales from where the necks join. Nothing got through there.");
      p.boat("epic", "sevenprow");
      p.relic("mythic", "rod", "relic-seventhneck", "The Seventh Neck", { reel: 0.85, luck: 0.16, damage: 0.1 }, ["#1f4a2c", "#ffe85a"], "The last neck, dried straight, with the head still on the end of it. It strikes by itself.");
    });
    pool("palewalker", (p) => {
      p.bundle("walker-salt", "Salt-white Coin", { crowns: 540 }, "Crowns bleached blank by wherever it had been standing.");
      p.bundle("walker-bone", "Mast Bone", { plate: 34, fiber: 14 }, "Sections of leg, hollow, each longer than the boat.");
      p.bundle("walker-eyes", "Small Bright Eyes", { pearl: 7, glimmer: 2 }, "It had more of them than it showed.");
      p.relic("fine", "robe", "relic-stiltwrap", "Stilt-wrap Coat", { speed: 0.14, damage: 0.25 }, ["#eeeae0", "#9a968c"], "The bindings from its ankles, sewn into a long pale coat.");
      p.gun("rare", "gun-walkersight", "Walker's Sight", { range: 0.2, damage: 0.1 }, "A sight made from the lens of its eye. The gun reaches as far as it could see.");
      p.relic("rare", "mask", "relic-smallhead", "Small-Head Mask", { xp: 0.15, sight: 0.5, quiet: 0.25 }, ["#f4f0e6", "#ff6a4a"], "The whole of its face, which was not much. It turns, very slightly, to follow things.");
      p.boat("epic", "stiltwalker");
      p.relic("mythic", "robe", "relic-palestride", "The Pale Stride", { speed: 0.3, damage: 0.4, guard: 0.3 }, ["#ffffff", "#ff8a6a"], "Wearing it, the boat seems to step over the swell rather than climb it.");
    });
    pool("spiralking", (p) => {
      p.bundle("spiral-chamber", "A Chamber of Old Coin", { crowns: 600 }, "One chamber of the shell had been used as a strongroom.");
      p.bundle("spiral-nacre", "Sheets of Nacre", { plate: 32, pearl: 6 }, "Shell as thick as a door and bright on the inside.");
      p.bundle("spiral-water", "Old Water", { pearl: 9, glimmer: 2 }, "Sealed in the innermost chamber. It has set hard and shines.");
      p.relic("fine", "hat", "relic-chamberhat", "Chamber-shell Hat", { hull: 260, armor: 0.14 }, ["#f0e0c8", "#8a3a22"], "The outermost chamber, tiger-striped, worn point backwards.");
      p.relic("rare", "rod", "relic-siphonrod", "Siphon Rod", { reel: 0.6, luck: 0.1, pearl: 0.15 }, ["#e8d0b0", "#8fe8ff"], "The King's siphon on a long butt. It draws the fish in, and sometimes a pearl with it.");
      p.gun("epic", "gun-spiralbore", "Spiral Bore", { damage: 0.2, range: 0.1 }, "A barrel rifled along the shell's own curve. The shot spins, and bites.");
      p.boat("epic", "chamberedboat");
      p.relic("mythic", "mask", "relic-spiraleye", "The King's Spiral Eye", { xp: 0.3, sight: 0.6, quiet: 0.3, luck: 0.08 }, ["#fff4e0", "#5ad8ff"], "An eye with no lens, only a pinhole, and it saw everything for longer than there have been boats.");
    });
    pool("frostwing", (p) => {
      p.bundle("frost-cache", "Ice-locked Chest", { crowns: 680 }, "It had been in the nest, under the ice, since before the ice.");
      p.bundle("frost-pinions", "Fallen Pinions", { fiber: 34, plate: 20 }, "Each feather of ice has a quill of something tougher.");
      p.bundle("frost-cores", "Rime Cores", { pearl: 10, glimmer: 2 }, "The cold hearts of the largest icicles. They do not melt.");
      p.relic("fine", "mask", "relic-rimevisor", "Rime Visor", { xp: 0.14, sight: 0.4, quiet: 0.2 }, ["#bfe8f4", "#ffffff"], "A sliver of wing-ice with a slot to see through. No glare gets past it.");
      p.relic("rare", "robe", "relic-pinioncloak", "Pinion Cloak", { speed: 0.2, damage: 0.45 }, ["#8fd0ea", "#3a6a8a"], "A cloak of ice feathers that ring against each other in a following wind.");
      p.gun("epic", "gun-rime", "Rime Charge", { damage: 0.25, pierce: 1 }, "Powder cut with frost. The ball leaves a white line in the air and goes through what it hits.");
      p.boat("epic", "frostglider");
      p.relic("mythic", "hat", "relic-frostcrown", "The Frost Crown", { hull: 420, armor: 0.25, guard: 0.3 }, ["#e8fbff", "#5ac8ff"], "The crest from its brow: a crown of clear ice that breaks the sea before the sea reaches the hull.");
    });
    pool("keptone", (p) => {
      p.bundle("kept-offerings", "Gate Offerings", { crowns: 720 }, "Left at the gate over a very long time, by people who knew what was behind it.");
      p.bundle("kept-scales", "White Scale", { scale: 60, pearl: 6 }, "Each one the size of a plate, and no colour at all.");
      p.bundle("kept-lamps", "Avenue Lamps", { pearl: 10, glimmer: 3 }, "The lamps from the avenue. They light when it gets dark, by themselves.");
      p.relic("fine", "robe", "relic-shedskin", "Shed-skin Robe", { speed: 0.16, damage: 0.4 }, ["#f6f4ee", "#b8bcc6"], "One sloughed skin, whole, light as paper and much harder to tear.");
      p.relic("rare", "hat", "relic-gatehelm", "Gate-bar Helm", { hull: 340, armor: 0.2 }, ["#a8322c", "#f6f4ee"], "Forged from a bar of the Pale Gate. It kept the Kept One in; it will keep most things out.");
      p.gun("epic", "gun-palepowder", "Pale Powder", { damage: 0.3 }, "White powder that burns without smoke. Nothing that it hits is quite the same colour afterwards.");
      p.relic("epic", "mask", "relic-colourless", "Colourless Mask", { xp: 0.25, sight: 0.5, quiet: 0.35, stealth: 0.2 }, ["#ffffff", "#d8241a"], "A white face with one red line. Fish do not see it. Neither do raiders.");
      p.boat("mythic", "palebarque");
    });
    pool("custodian", (p) => {
      p.bundle("custodian-vault", "City Vault", { crowns: 800 }, "It was keeping this. It had forgotten for whom.");
      p.bundle("custodian-plate", "Old-world Plate", { salvage: 44, plate: 30 }, "Metal that has not rusted in all that time.");
      p.bundle("custodian-cells", "Light Cells", { pearl: 12, glimmer: 3 }, "Small sealed lamps that are still, somehow, on.");
      p.relic("fine", "mask", "relic-lensmask", "Lens-plate Mask", { xp: 0.18, sight: 0.5, quiet: 0.2 }, ["#6f7f8a", "#ff5a3a"], "A plate of its eye-glass with a strap. It marks what moves.");
      p.relic("rare", "rod", "relic-cablerod", "Cable-wound Rod", { reel: 0.7, luck: 0.12 }, ["#3a444e", "#b9c7c9"], "Wound with cable from its arm. Nothing has broken that cable yet.");
      p.gun("epic", "gun-custodianeye", "Custodian's Eye", { reload: 0.2, damage: 0.15 }, "Its one eye, mounted over the breech. It lays the gun before the crew can.");
      p.relic("epic", "hat", "relic-shoulderhelm", "Shoulder-plate Helm", { hull: 400, armor: 0.24 }, ["#8a9aa6", "#232c36"], "One shoulder plate, beaten round. It is a little too big for anyone.");
      p.boat("mythic", "lastengine");
    });
    // The eighteen: three bundles, a relic of each rarity (one for each place it can be worn), and something for the gun.
    pool("kunwhale", (p) => {
      p.bundle("kunwhale-hoard", "Hoard of Kun", { crowns: 820 }, "What Kun had gathered, or swallowed.");
      p.bundle("kunwhale-remains", "Remains of Kun", { plate:33, salvage: 17 }, "What was left of Kun when the water cleared.");
      p.bundle("kunwhale-lights", "Lights of Kun", { pearl: 11, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "rod", "relic-kunwhale-rod", "Baleen Rod", { reel: 0.4, luck: 0.08 }, ["#27405e", "#f4e9c8"], "Taken from Kun, the Sea That Swims.");
      p.relic("rare", "hat", "relic-kunwhale-hat", "Brow of Kun", { hull: 280, armor: 0.17 }, ["#27405e", "#f4e9c8"], "Taken from Kun, the Sea That Swims.");
      p.relic("epic", "robe", "relic-kunwhale-robe", "Mantle of the Northern Deep", { speed: 0.13, damage: 0.36 }, ["#27405e", "#f4e9c8"], "Taken from Kun, the Sea That Swims.");
      p.relic("mythic", "mask", "relic-kunwhale-mask", "The Eye That Saw the Sky", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#27405e", "#f4e9c8"], "Taken from Kun, the Sea That Swims.");
      p.gun("fine", "gun-kunwhale", "Kun's Breath", { damage: 0.14 }, "Shot made from what Kun left.");
    });
    pool("taotiemaw", (p) => {
      p.bundle("taotiemaw-hoard", "Hoard of The Face", { crowns: 760 }, "What the Face had gathered, or swallowed.");
      p.bundle("taotiemaw-remains", "Remains of The Face", { plate:31, salvage: 16 }, "What was left of the Face when the water cleared.");
      p.bundle("taotiemaw-lights", "Lights of The Face", { pearl: 10, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "mask", "relic-taotiemaw-mask", "Bronze Jaw Mask", { xp: 0.15, sight: 0.4, quiet: 0.2 }, ["#6a5a3a", "#e84a2a"], "Taken from The Hungering Face.");
      p.relic("rare", "robe", "relic-taotiemaw-robe", "Glutton's Sash", { speed: 0.1, damage: 0.28 }, ["#6a5a3a", "#e84a2a"], "Taken from The Hungering Face.");
      p.relic("epic", "rod", "relic-taotiemaw-rod", "Tusk-hook Rod", { reel: 0.72, luck: 0.14 }, ["#6a5a3a", "#e84a2a"], "Taken from The Hungering Face.");
      p.relic("mythic", "hat", "relic-taotiemaw-hat", "The Face That Eats", { hull: 480, armor: 0.29 }, ["#6a5a3a", "#e84a2a"], "Taken from The Hungering Face.");
      p.gun("fine", "gun-taotiemaw", "Hungering Bore", { reload: 0.15 }, "Shot made from what the Face left.");
    });
    pool("lanternwidow", (p) => {
      p.bundle("lanternwidow-hoard", "Hoard of The Widow", { crowns: 780 }, "What the Widow had gathered, or swallowed.");
      p.bundle("lanternwidow-remains", "Remains of The Widow", { plate:31, salvage: 16 }, "What was left of the Widow when the water cleared.");
      p.bundle("lanternwidow-lights", "Lights of The Widow", { pearl: 11, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "hat", "relic-lanternwidow-hat", "Widow's Veil Hat", { hull: 200, armor: 0.12 }, ["#1a1420", "#ffd86a"], "Taken from The Lantern Widow.");
      p.relic("rare", "rod", "relic-lanternwidow-rod", "Lure-stalk Rod", { reel: 0.56, luck: 0.11 }, ["#1a1420", "#ffd86a"], "Taken from The Lantern Widow.");
      p.relic("epic", "robe", "relic-lanternwidow-robe", "Mourning Robe", { speed: 0.13, damage: 0.36 }, ["#1a1420", "#ffd86a"], "Taken from The Lantern Widow.");
      p.relic("mythic", "mask", "relic-lanternwidow-mask", "The Widow's Lantern", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#1a1420", "#ffd86a"], "Taken from The Lantern Widow.");
      p.gun("fine", "gun-lanternwidow", "Lantern Shot", { range: 0.2 }, "Shot made from what the Widow left.");
    });
    pool("bellmother", (p) => {
      p.bundle("bellmother-hoard", "Hoard of The Bell", { crowns: 620 }, "What the Bell had gathered, or swallowed.");
      p.bundle("bellmother-remains", "Remains of The Bell", { fiber:26, salvage: 13 }, "What was left of the Bell when the water cleared.");
      p.bundle("bellmother-lights", "Lights of The Bell", { pearl: 8, glimmer: 2 }, "Small bright things that came up after it.");
      p.relic("fine", "rod", "relic-bellmother-rod", "Bell-rope Rod", { reel: 0.4, luck: 0.08 }, ["#3a6a6a", "#f0c060"], "Taken from The Drowned Bell.");
      p.relic("rare", "hat", "relic-bellmother-hat", "Clapper Helm", { hull: 280, armor: 0.17 }, ["#3a6a6a", "#f0c060"], "Taken from The Drowned Bell.");
      p.relic("epic", "mask", "relic-bellmother-mask", "Verdigris Mask", { xp: 0.27, sight: 0.72, quiet: 0.36 }, ["#3a6a6a", "#f0c060"], "Taken from The Drowned Bell.");
      p.relic("mythic", "robe", "relic-bellmother-robe", "The Toll", { speed: 0.17, damage: 0.48 }, ["#3a6a6a", "#f0c060"], "Taken from The Drowned Bell.");
      p.gun("fine", "gun-bellmother", "Bell-metal Shot", { blast: 0.25 }, "Shot made from what the Bell left.");
    });
    pool("thousandeyes", (p) => {
      p.bundle("thousandeyes-hoard", "Hoard of The Shoal", { crowns: 600 }, "What the Shoal had gathered, or swallowed.");
      p.bundle("thousandeyes-remains", "Remains of The Shoal", { scale:25, salvage: 12 }, "What was left of the Shoal when the water cleared.");
      p.bundle("thousandeyes-lights", "Lights of The Shoal", { pearl: 8, glimmer: 2 }, "Small bright things that came up after it.");
      p.relic("fine", "robe", "relic-thousandeyes-robe", "Silverside Robe", { speed: 0.07, damage: 0.2 }, ["#c8d8e8", "#ffe04a"], "Taken from The Shoal With One Mind.");
      p.relic("rare", "mask", "relic-thousandeyes-mask", "Mask of Many Eyes", { xp: 0.21, sight: 0.56, quiet: 0.28 }, ["#c8d8e8", "#ffe04a"], "Taken from The Shoal With One Mind.");
      p.relic("epic", "rod", "relic-thousandeyes-rod", "Shoal-line Rod", { reel: 0.72, luck: 0.14 }, ["#c8d8e8", "#ffe04a"], "Taken from The Shoal With One Mind.");
      p.relic("mythic", "hat", "relic-thousandeyes-hat", "The One Mind", { hull: 480, armor: 0.29 }, ["#c8d8e8", "#ffe04a"], "Taken from The Shoal With One Mind.");
      p.gun("fine", "gun-thousandeyes", "Scattershot of Scales", { damage: 0.14 }, "Shot made from what the Shoal left.");
    });
    pool("stormroc", (p) => {
      p.bundle("stormroc-hoard", "Hoard of Peng", { crowns: 800 }, "What Peng had gathered, or swallowed.");
      p.bundle("stormroc-remains", "Remains of Peng", { plate:32, salvage: 16 }, "What was left of Peng when the water cleared.");
      p.bundle("stormroc-lights", "Lights of Peng", { pearl: 11, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "hat", "relic-stormroc-hat", "Pinion Hat", { hull: 200, armor: 0.12 }, ["#3a4654", "#f2f6ff"], "Taken from Peng of the Squall.");
      p.relic("rare", "robe", "relic-stormroc-robe", "Squall Cloak", { speed: 0.1, damage: 0.28 }, ["#3a4654", "#f2f6ff"], "Taken from Peng of the Squall.");
      p.relic("epic", "rod", "relic-stormroc-rod", "Thunder-quill Rod", { reel: 0.72, luck: 0.14 }, ["#3a4654", "#f2f6ff"], "Taken from Peng of the Squall.");
      p.relic("mythic", "mask", "relic-stormroc-mask", "The Ninety Thousand Li", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#3a4654", "#f2f6ff"], "Taken from Peng of the Squall.");
      p.gun("fine", "gun-stormroc", "Peng's Thunder", { reload: 0.15 }, "Shot made from what Peng left.");
    });
    pool("boneferry", (p) => {
      p.bundle("boneferry-hoard", "Hoard of The Ferry", { crowns: 740 }, "What the Ferry had gathered, or swallowed.");
      p.bundle("boneferry-remains", "Remains of The Ferry", { plate:30, salvage: 15 }, "What was left of the Ferry when the water cleared.");
      p.bundle("boneferry-lights", "Lights of The Ferry", { pearl: 10, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "hat", "relic-boneferry-hat", "Ferryman's Cowl", { hull: 200, armor: 0.12 }, ["#d8d0b8", "#7ad0c0"], "Taken from The Bone Ferry.");
      p.relic("rare", "rod", "relic-boneferry-rod", "Rib-oar Rod", { reel: 0.56, luck: 0.11 }, ["#d8d0b8", "#7ad0c0"], "Taken from The Bone Ferry.");
      p.relic("epic", "robe", "relic-boneferry-robe", "Shroud of Passage", { speed: 0.13, damage: 0.36 }, ["#d8d0b8", "#7ad0c0"], "Taken from The Bone Ferry.");
      p.relic("mythic", "mask", "relic-boneferry-mask", "The Last Fare", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#d8d0b8", "#7ad0c0"], "Taken from The Bone Ferry.");
      p.gun("fine", "gun-boneferry", "Knucklebone Shot", { range: 0.2 }, "Shot made from what the Ferry left.");
    });
    pool("inkempress", (p) => {
      p.bundle("inkempress-hoard", "Hoard of The Empress", { crowns: 720 }, "What the Empress had gathered, or swallowed.");
      p.bundle("inkempress-remains", "Remains of The Empress", { fiber:29, salvage: 15 }, "What was left of the Empress when the water cleared.");
      p.bundle("inkempress-lights", "Lights of The Empress", { pearl: 10, glimmer: 2 }, "Small bright things that came up after it.");
      p.relic("fine", "rod", "relic-inkempress-rod", "Brush-arm Rod", { reel: 0.4, luck: 0.08 }, ["#2a1a3a", "#f0d8ff"], "Taken from The Ink Empress.");
      p.relic("rare", "mask", "relic-inkempress-mask", "Inkstone Mask", { xp: 0.21, sight: 0.56, quiet: 0.28 }, ["#2a1a3a", "#f0d8ff"], "Taken from The Ink Empress.");
      p.relic("epic", "robe", "relic-inkempress-robe", "Robe of Eight Sleeves", { speed: 0.13, damage: 0.36 }, ["#2a1a3a", "#f0d8ff"], "Taken from The Ink Empress.");
      p.relic("mythic", "hat", "relic-inkempress-hat", "The Empress's Seal", { hull: 480, armor: 0.29 }, ["#2a1a3a", "#f0d8ff"], "Taken from The Ink Empress.");
      p.gun("fine", "gun-inkempress", "Ink Shot", { blast: 0.25 }, "Shot made from what the Empress left.");
    });
    pool("mirrorkoi", (p) => {
      p.bundle("mirrorkoi-hoard", "Hoard of The Koi", { crowns: 680 }, "What the Koi had gathered, or swallowed.");
      p.bundle("mirrorkoi-remains", "Remains of The Koi", { scale:28, salvage: 14 }, "What was left of the Koi when the water cleared.");
      p.bundle("mirrorkoi-lights", "Lights of The Koi", { pearl: 9, glimmer: 2 }, "Small bright things that came up after it.");
      p.relic("fine", "mask", "relic-mirrorkoi-mask", "Mirror-scale Mask", { xp: 0.15, sight: 0.4, quiet: 0.2 }, ["#e8eef4", "#ff9a3a"], "Taken from The Mirror Koi.");
      p.relic("rare", "rod", "relic-mirrorkoi-rod", "Koi-whisker Rod", { reel: 0.56, luck: 0.11 }, ["#e8eef4", "#ff9a3a"], "Taken from The Mirror Koi.");
      p.relic("epic", "robe", "relic-mirrorkoi-robe", "Robe of Still Water", { speed: 0.13, damage: 0.36 }, ["#e8eef4", "#ff9a3a"], "Taken from The Mirror Koi.");
      p.relic("mythic", "hat", "relic-mirrorkoi-hat", "The Unbroken Mirror", { hull: 480, armor: 0.29 }, ["#e8eef4", "#ff9a3a"], "Taken from The Mirror Koi.");
      p.gun("fine", "gun-mirrorkoi", "Mirror Shot", { damage: 0.14 }, "Shot made from what the Koi left.");
    });
    pool("wreckbearer", (p) => {
    p.bundle("wreckbearer-hoard", "Hoard of The Wreckbearer", { crowns: 700 }, "What The Wreckbearer had gathered, or swallowed.");
    p.bundle("wreckbearer-remains", "Remains of The Wreckbearer", { salvage: 26 }, "What was left of The Wreckbearer when the water cleared.");
    p.bundle("wreckbearer-lights", "Lights of The Wreckbearer", { pearl: 9, glimmer: 2 }, "Small bright things that came up after it.");
    p.relic("fine", "hat", "relic-wreckbearer-hat", "Captain's Drowned Hat", { hull: 210, armor: 0.12 }, ["#cfe0e6","#5af0e0"], "Taken from The Wreckbearer.");
    p.relic("rare", "robe", "relic-wreckbearer-robe", "Sailcloth Coat", { speed: 0.1, damage: 0.28 }, ["#cfe0e6","#5af0e0"], "Taken from The Wreckbearer.");
    p.relic("epic", "rod", "relic-wreckbearer-rod", "Anchor-chain Rod", { reel: 0.72, luck: 0.14 }, ["#cfe0e6","#5af0e0"], "Taken from The Wreckbearer.");
    p.relic("mythic", "mask", "relic-wreckbearer-mask", "The Tentacled Beard", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#cfe0e6","#5af0e0"], "Taken from The Wreckbearer.");
    p.gun("fine", "gun-wreckbearer", "Ghost Broadside", { reload: 0.15 }, "Shot made from what Wreckbearer left.");
  });
  pool("hulkclaw", (p) => {
    p.bundle("hulkclaw-hoard", "Hoard of Hulkclaw", { crowns: 700 }, "What Hulkclaw had gathered, or swallowed.");
    p.bundle("hulkclaw-remains", "Remains of Hulkclaw", { plate: 26, salvage: 14 }, "What was left of Hulkclaw when the water cleared.");
    p.bundle("hulkclaw-lights", "Lights of Hulkclaw", { pearl: 9, glimmer: 2 }, "Small bright things that came up after it.");
    p.relic("fine", "hat", "relic-hulkclaw-hat", "Crow's-nest Cap", { hull: 210, armor: 0.12 }, ["#5a3a6a","#c8b060"], "Taken from Hulkclaw.");
    p.relic("rare", "robe", "relic-hulkclaw-robe", "Shroud-rope Robe", { speed: 0.1, damage: 0.28 }, ["#5a3a6a","#c8b060"], "Taken from Hulkclaw.");
    p.relic("epic", "rod", "relic-hulkclaw-rod", "Mainmast Rod", { reel: 0.72, luck: 0.14 }, ["#5a3a6a","#c8b060"], "Taken from Hulkclaw.");
    p.relic("mythic", "mask", "relic-hulkclaw-mask", "The Figurehead's Face", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#5a3a6a","#c8b060"], "Taken from Hulkclaw.");
    p.gun("fine", "gun-hulkclaw", "Deck-gun Shot", { reload: 0.15 }, "Shot made from what Hulkclaw left.");
  });
  pool("tidepaladin", (p) => {
    p.bundle("tidepaladin-hoard", "Hoard of The Tide Paladin", { crowns: 700 }, "What The Tide Paladin had gathered, or swallowed.");
    p.bundle("tidepaladin-remains", "Remains of The Tide Paladin", { plate: 26, salvage: 14 }, "What was left of The Tide Paladin when the water cleared.");
    p.bundle("tidepaladin-lights", "Lights of The Tide Paladin", { pearl: 9, glimmer: 2 }, "Small bright things that came up after it.");
    p.relic("fine", "hat", "relic-tidepaladin-hat", "Scallop Hood", { hull: 210, armor: 0.12 }, ["#3a78d0","#e84a8a"], "Taken from The Tide Paladin.");
    p.relic("rare", "robe", "relic-tidepaladin-robe", "Sea-fan Kilt", { speed: 0.1, damage: 0.28 }, ["#3a78d0","#e84a8a"], "Taken from The Tide Paladin.");
    p.relic("epic", "rod", "relic-tidepaladin-rod", "Blade-claw Rod", { reel: 0.72, luck: 0.14 }, ["#3a78d0","#e84a8a"], "Taken from The Tide Paladin.");
    p.relic("mythic", "mask", "relic-tidepaladin-mask", "The Paladin's Visor", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#3a78d0","#e84a8a"], "Taken from The Tide Paladin.");
    p.gun("fine", "gun-tidepaladin", "Coral Bolt", { reload: 0.15 }, "Shot made from what Tide Paladin left.");
  });
  pool("lanternwarden", (p) => {
    p.bundle("lanternwarden-hoard", "Hoard of The Lantern Warden", { crowns: 700 }, "What The Lantern Warden had gathered, or swallowed.");
    p.bundle("lanternwarden-remains", "Remains of The Lantern Warden", { pearl: 26, salvage: 14 }, "What was left of The Lantern Warden when the water cleared.");
    p.bundle("lanternwarden-lights", "Lights of The Lantern Warden", { pearl: 9, glimmer: 2 }, "Small bright things that came up after it.");
    p.relic("fine", "hat", "relic-lanternwarden-hat", "Tergite Helm", { hull: 210, armor: 0.12 }, ["#8a9070","#ffb84a"], "Taken from The Lantern Warden.");
    p.relic("rare", "robe", "relic-lanternwarden-robe", "Plate-scale Robe", { speed: 0.1, damage: 0.28 }, ["#8a9070","#ffb84a"], "Taken from The Lantern Warden.");
    p.relic("epic", "rod", "relic-lanternwarden-rod", "Lantern-dome Rod", { reel: 0.72, luck: 0.14 }, ["#8a9070","#ffb84a"], "Taken from The Lantern Warden.");
    p.relic("mythic", "mask", "relic-lanternwarden-mask", "The Amber Eye", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#8a9070","#ffb84a"], "Taken from The Lantern Warden.");
    p.gun("fine", "gun-lanternwarden", "Lantern Shot", { reload: 0.15 }, "Shot made from what Lantern Warden left.");
  });
  pool("reefcolossus", (p) => {
      p.bundle("reefcolossus-hoard", "Hoard of The Reef", { crowns: 620 }, "What the Reef had gathered, or swallowed.");
      p.bundle("reefcolossus-remains", "Remains of The Reef", { plate:26, salvage: 13 }, "What was left of the Reef when the water cleared.");
      p.bundle("reefcolossus-lights", "Lights of The Reef", { pearl: 8, glimmer: 2 }, "Small bright things that came up after it.");
      p.relic("fine", "hat", "relic-reefcolossus-hat", "Brain-coral Helm", { hull: 200, armor: 0.12 }, ["#e06a5a", "#4ae0d0"], "Taken from The Walking Reef.");
      p.relic("rare", "robe", "relic-reefcolossus-robe", "Fan-coral Robe", { speed: 0.1, damage: 0.28 }, ["#e06a5a", "#4ae0d0"], "Taken from The Walking Reef.");
      p.relic("epic", "rod", "relic-reefcolossus-rod", "Staghorn Rod", { reel: 0.72, luck: 0.14 }, ["#e06a5a", "#4ae0d0"], "Taken from The Walking Reef.");
      p.relic("mythic", "mask", "relic-reefcolossus-mask", "The Living Crown", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#e06a5a", "#4ae0d0"], "Taken from The Walking Reef.");
      p.gun("fine", "gun-reefcolossus", "Coral Shot", { reload: 0.15 }, "Shot made from what the Reef left.");
    });
    pool("rimefang", (p) => {
      p.bundle("rimefang-hoard", "Hoard of Rimefang", { crowns: 780 }, "What Rimefang had gathered, or swallowed.");
      p.bundle("rimefang-remains", "Remains of Rimefang", { plate:31, salvage: 16 }, "What was left of Rimefang when the water cleared.");
      p.bundle("rimefang-lights", "Lights of Rimefang", { pearl: 11, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "rod", "relic-rimefang-rod", "Ice-tooth Rod", { reel: 0.4, luck: 0.08 }, ["#dfeef6", "#6ad8ff"], "Taken from Rimefang.");
      p.relic("rare", "hat", "relic-rimefang-hat", "Rime Hood", { hull: 280, armor: 0.17 }, ["#dfeef6", "#6ad8ff"], "Taken from Rimefang.");
      p.relic("epic", "robe", "relic-rimefang-robe", "Sharkskin Coat", { speed: 0.13, damage: 0.36 }, ["#dfeef6", "#6ad8ff"], "Taken from Rimefang.");
      p.relic("mythic", "mask", "relic-rimefang-mask", "The Winter Jaw", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#dfeef6", "#6ad8ff"], "Taken from Rimefang.");
      p.gun("fine", "gun-rimefang", "Icicle Shot", { range: 0.2 }, "Shot made from what Rimefang left.");
    });
    pool("xuanwu", (p) => {
      p.bundle("xuanwu-hoard", "Hoard of Xuanwu", { crowns: 800 }, "What Xuanwu had gathered, or swallowed.");
      p.bundle("xuanwu-remains", "Remains of Xuanwu", { plate:32, salvage: 16 }, "What was left of Xuanwu when the water cleared.");
      p.bundle("xuanwu-lights", "Lights of Xuanwu", { pearl: 11, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "hat", "relic-xuanwu-hat", "Black Scute Helm", { hull: 200, armor: 0.12 }, ["#2a2a2e", "#ff6a2a"], "Taken from Xuanwu of the Vents.");
      p.relic("rare", "rod", "relic-xuanwu-rod", "Serpent-coil Rod", { reel: 0.56, luck: 0.11 }, ["#2a2a2e", "#ff6a2a"], "Taken from Xuanwu of the Vents.");
      p.relic("epic", "robe", "relic-xuanwu-robe", "Cinder Robe", { speed: 0.13, damage: 0.36 }, ["#2a2a2e", "#ff6a2a"], "Taken from Xuanwu of the Vents.");
      p.relic("mythic", "mask", "relic-xuanwu-mask", "The Dark Warrior's Face", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#2a2a2e", "#ff6a2a"], "Taken from Xuanwu of the Vents.");
      p.gun("fine", "gun-xuanwu", "Vent-fire Shot", { blast: 0.25 }, "Shot made from what Xuanwu left.");
    });
    pool("drownedking", (p) => {
      p.bundle("drownedking-hoard", "Hoard of The King", { crowns: 820 }, "What the King had gathered, or swallowed.");
      p.bundle("drownedking-remains", "Remains of The King", { plate:33, salvage: 17 }, "What was left of the King when the water cleared.");
      p.bundle("drownedking-lights", "Lights of The King", { pearl: 11, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "hat", "relic-drownedking-hat", "Drowned Crown", { hull: 200, armor: 0.12 }, ["#3a5a5a", "#f2d24a"], "Taken from The Drowned King.");
      p.relic("rare", "rod", "relic-drownedking-rod", "Sceptre Rod", { reel: 0.56, luck: 0.11 }, ["#3a5a5a", "#f2d24a"], "Taken from The Drowned King.");
      p.relic("epic", "robe", "relic-drownedking-robe", "Robe of State", { speed: 0.13, damage: 0.36 }, ["#3a5a5a", "#f2d24a"], "Taken from The Drowned King.");
      p.relic("mythic", "mask", "relic-drownedking-mask", "The King's Death Mask", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#3a5a5a", "#f2d24a"], "Taken from The Drowned King.");
      p.gun("fine", "gun-drownedking", "Royal Salute", { damage: 0.14 }, "Shot made from what the King left.");
    });
    pool("teethchoir", (p) => {
      p.bundle("teethchoir-hoard", "Hoard of The Choir", { crowns: 760 }, "What the Choir had gathered, or swallowed.");
      p.bundle("teethchoir-remains", "Remains of The Choir", { plate:31, salvage: 16 }, "What was left of the Choir when the water cleared.");
      p.bundle("teethchoir-lights", "Lights of The Choir", { pearl: 10, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "mask", "relic-teethchoir-mask", "Chorister's Mask", { xp: 0.15, sight: 0.4, quiet: 0.2 }, ["#4a1a22", "#fff0e0"], "Taken from The Choir of Teeth.");
      p.relic("rare", "rod", "relic-teethchoir-rod", "Fang-row Rod", { reel: 0.56, luck: 0.11 }, ["#4a1a22", "#fff0e0"], "Taken from The Choir of Teeth.");
      p.relic("epic", "robe", "relic-teethchoir-robe", "Cassock of Scales", { speed: 0.13, damage: 0.36 }, ["#4a1a22", "#fff0e0"], "Taken from The Choir of Teeth.");
      p.relic("mythic", "hat", "relic-teethchoir-hat", "The Last Hymn", { hull: 480, armor: 0.29 }, ["#4a1a22", "#fff0e0"], "Taken from The Choir of Teeth.");
      p.gun("fine", "gun-teethchoir", "Tooth Shot", { reload: 0.15 }, "Shot made from what the Choir left.");
    });
    pool("hermitcathedral", (p) => {
      p.bundle("hermitcathedral-hoard", "Hoard of The Cathedral", { crowns: 740 }, "What the Cathedral had gathered, or swallowed.");
      p.bundle("hermitcathedral-remains", "Remains of The Cathedral", { plate:30, salvage: 15 }, "What was left of the Cathedral when the water cleared.");
      p.bundle("hermitcathedral-lights", "Lights of The Cathedral", { pearl: 10, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "hat", "relic-hermitcathedral-hat", "Spire Hat", { hull: 200, armor: 0.12 }, ["#8a8478", "#ffcf6a"], "Taken from The Hermit Cathedral.");
      p.relic("rare", "robe", "relic-hermitcathedral-robe", "Buttress Robe", { speed: 0.1, damage: 0.28 }, ["#8a8478", "#ffcf6a"], "Taken from The Hermit Cathedral.");
      p.relic("epic", "rod", "relic-hermitcathedral-rod", "Bell-pull Rod", { reel: 0.72, luck: 0.14 }, ["#8a8478", "#ffcf6a"], "Taken from The Hermit Cathedral.");
      p.relic("mythic", "mask", "relic-hermitcathedral-mask", "The Rose Window", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#8a8478", "#ffcf6a"], "Taken from The Hermit Cathedral.");
      p.gun("fine", "gun-hermitcathedral", "Cathedral Stone", { range: 0.2 }, "Shot made from what the Cathedral left.");
    });
    pool("theveil", (p) => {
      p.bundle("theveil-hoard", "Hoard of The Veil", { crowns: 840 }, "What the Veil had gathered, or swallowed.");
      p.bundle("theveil-remains", "Remains of The Veil", { fiber:33, salvage: 17 }, "What was left of the Veil when the water cleared.");
      p.bundle("theveil-lights", "Lights of The Veil", { pearl: 12, glimmer: 3 }, "Small bright things that came up after it.");
      p.relic("fine", "rod", "relic-theveil-rod", "Veil-thread Rod", { reel: 0.4, luck: 0.08 }, ["#e8e4f0", "#c8a0ff"], "Taken from The Veil.");
      p.relic("rare", "hat", "relic-theveil-hat", "Hood of Mist", { hull: 280, armor: 0.17 }, ["#e8e4f0", "#c8a0ff"], "Taken from The Veil.");
      p.relic("epic", "robe", "relic-theveil-robe", "Mantle of the Far Side", { speed: 0.13, damage: 0.36 }, ["#e8e4f0", "#c8a0ff"], "Taken from The Veil.");
      p.relic("mythic", "mask", "relic-theveil-mask", "The Other Side", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#e8e4f0", "#c8a0ff"], "Taken from The Veil.");
      p.gun("fine", "gun-theveil", "Mist Shot", { blast: 0.25 }, "Shot made from what the Veil left.");
    });
    pool("rootmother", (p) => {
      p.bundle("rootmother-hoard", "Hoard of The Mother", { crowns: 600 }, "What the Mother had gathered, or swallowed.");
      p.bundle("rootmother-remains", "Remains of The Mother", { fiber:25, salvage: 12 }, "What was left of the Mother when the water cleared.");
      p.bundle("rootmother-lights", "Lights of The Mother", { pearl: 8, glimmer: 2 }, "Small bright things that came up after it.");
      p.relic("fine", "rod", "relic-rootmother-rod", "Prop-root Rod", { reel: 0.4, luck: 0.08 }, ["#4a5a2a", "#f078a0"], "Taken from The Mangrove Mother.");
      p.relic("rare", "hat", "relic-rootmother-hat", "Seed-pod Hat", { hull: 280, armor: 0.17 }, ["#4a5a2a", "#f078a0"], "Taken from The Mangrove Mother.");
      p.relic("epic", "robe", "relic-rootmother-robe", "Bark Robe", { speed: 0.13, damage: 0.36 }, ["#4a5a2a", "#f078a0"], "Taken from The Mangrove Mother.");
      p.relic("mythic", "mask", "relic-rootmother-mask", "The First Root", { xp: 0.36, sight: 0.96, quiet: 0.48 }, ["#4a5a2a", "#f078a0"], "Taken from The Mangrove Mother.");
      p.gun("fine", "gun-rootmother", "Seed-pod Shot", { damage: 0.14 }, "Shot made from what the Mother left.");
    });
    pool("mooneel", (p) => {
      p.bundle("mooneel-hoard", "Hoard of The Eel", { crowns: 700 }, "What the Eel had gathered, or swallowed.");
      p.bundle("mooneel-remains", "Remains of The Eel", { plate:29, salvage: 14 }, "What was left of the Eel when the water cleared.");
      p.bundle("mooneel-lights", "Lights of The Eel", { pearl: 9, glimmer: 2 }, "Small bright things that came up after it.");
      p.relic("fine", "mask", "relic-mooneel-mask", "Moonlit Mask", { xp: 0.15, sight: 0.4, quiet: 0.2 }, ["#c8d4e8", "#fff6c8"], "Taken from The Moon Eel.");
      p.relic("rare", "robe", "relic-mooneel-robe", "Tide Robe", { speed: 0.1, damage: 0.28 }, ["#c8d4e8", "#fff6c8"], "Taken from The Moon Eel.");
      p.relic("epic", "rod", "relic-mooneel-rod", "Crescent Rod", { reel: 0.72, luck: 0.14 }, ["#c8d4e8", "#fff6c8"], "Taken from The Moon Eel.");
      p.relic("mythic", "hat", "relic-mooneel-hat", "The Full Moon", { hull: 480, armor: 0.29 }, ["#c8d4e8", "#fff6c8"], "Taken from The Moon Eel.");
      p.gun("fine", "gun-mooneel", "Moonshot", { reload: 0.15 }, "Shot made from what the Eel left.");
    });
  }
  // What the ship's gun gains from everything fitted to it: damage, range and blast are shares added to 1, reload a
  // share taken off (never below half), pierce a count of hulls a shot goes through.
  // The angler owns the base ranks. Actual rods are durable items, including the
  // six independent trophy recipes and boss drops in the same equipment slot.
  const shopRods = [
    ["reed", "Reed Rod", 1, 0, 0, 0, "A plain rod. Always in your case."],
    ["fine", "Spinetip Rod", 2, 35, -30, .22, "A soft tip gives you more time at short range."],
    ["glass", "Glassline Rod", 6, 155, 54, .08, "In kelp or reef water, breaches last 25% longer."],
    ["wire", "Stormwire Rod", 14, 435, 36, .19, "A flawless catch with two gold leaps earns half its value again."],
    ["deep", "Abyssal Rod", 24, 985, 92, .24, "Deep-water line. Two fewer difficulty points on a rare animal."],
    ["trade", "Tinker's Rod", 4, 105, 24, .14, "A perfect leap returns the bait on landing.", true],
    ["basket", "Shell Rod", 9, 235, 30, .16, "For every ten plates landed by rod or harpoon, keep one extra.", true]
  ].map(([id,name,level,price,reach,ease,text,merchant=false])=>({id,name,level,price,reach,ease,text,merchant,slot:"rod"}));
  const rodStock = Object.fromEntries(shopRods.map(r=>[r.id,r]));
  const traits = {
    "rod-flintjaw": [12, "Cast on heavy prey to tire it. Harpoon within 18 seconds to need one fewer iron."],
    "rod-tassel": [24, "Two gold leaps preserve the bait and award one extra fiber."],
    "rod-sailspear": [84, "Long casts beyond 300 units add 25% to the timing window."],
    "rod-narwhal": [48, "Tires heavy prey for 18 seconds: the harpoon needs two fewer irons."],
    "rod-drowncoil": [54, "The first perfect leap protects against one extra miss."],
    "rod-keptone": [90, "Every perfect leap pays 10% of the landed animal’s value."],
    "relic-mirrorkoi-rod": [38, "A perfect leap echoes once, protecting against an extra miss."],
    "relic-stormroc-rod": [85, "At over 300 units the timing window grows by 25%."],
    "relic-reefcolossus-rod": [55, "Keep one extra plate per ten landed by rod or harpoon."],
    "relic-xuanwu-rod": [44, "Cast before harpooning: for 18 seconds it needs two fewer irons."],
    "relic-lanternwidow-rod": [50, "Two fewer difficulty points on rare prey."],
    "relic-kunwhale-rod": [70, "A perfect leap returns the bait on landing."]
  };
  const rodBook = {...rodStock};
  for (const r of [...forge,...Object.values(relicById)].filter(x=>x.slot==="rod")) {
    if (forgeById[r.id]) r.from = null;
    const [reach,text] = traits[r.id] || [Math.round(85*r.stats.reel), "The creature’s strength adds reach and time above water."];
    rodBook[r.id]={...r,reach,text,ease:0};
  }
  // These are collections, never selectable perks. The rod and ride must be in use.
  const rodStyle = s=>{
    const r=rodBook[s.worn.rod||"reed"];
    return r.look?.style ? Math.min(5,r.look.style+1) : ({reed:1,fine:2,glass:3,wire:4,deep:5,trade:2,basket:3})[r.id];
  };
  const sets = [
    {level:3, boat:"lugger",rod:"fine",text:"The short tip gets its 30 reach back."},
    {level:7, boat:"koi",rod:"glass",pal:"reeffry",text:"Schooling fish ignore your approach. A flawless catch gives one extra scale."},
    {level:12,boat:"whaler",rod:"rod-flintjaw",text:"A tiring cast saves two irons, and lasts 30 seconds."}
  ];
  const hasSet = (s,set)=>s.boatId===set.boat && (s.worn.rod||"reed")===set.rod && (!set.pal||Boolean(s.companion));
  const slotWork = [
    {id:"guides",name:"Line guides",text:"+15 reach per craft",costs:[{credits:25,scale:5},{credits:95,plate:6},{credits:290,pearl:3}]},
    {id:"grip",name:"Wrapped grip",text:"+4% timing per craft",costs:[{credits:30,fiber:4},{credits:120,fiber:10},{credits:320,fiber:18,plate:6}]}
  ];
  const partSlots=["barrel","breech","shot"];
  const shopParts=[
    {id:"bore",slot:"barrel",name:"Rifled barrel",level:4,price:85,stats:{range:.35,reload:-.25},text:"Never fires while another tool is in hand. Combine the volley into one piercing ball. +35% reach, +25% reload time."},
    {id:"fan",slot:"shot",name:"Grapeshot",level:3,price:65,stats:{range:-.3},text:"Three lanes per gun, each at 48% power. −30% reach."},
    {id:"spring",slot:"breech",name:"Return spring",level:2,price:40,stats:{reload:.12,damage:-.06},text:"12% shorter reload. −6% power."},
    {id:"long",slot:"barrel",name:"Long barrel",level:6,price:120,stats:{range:.2,blast:-.15},text:"+20% reach. −15% blast radius."},
    {id:"heavy",slot:"shot",name:"Solid shot",level:4,price:95,stats:{damage:.22,reload:-.12},text:"+22% power. 12% longer reload."}
  ];
  for(const p of Object.values(gunModById)) p.slot = p.stats.reload ? "breech" : p.stats.range ? "barrel" : "shot";
  const parts={...gunModById,...Object.fromEntries(shopParts.map(p=>[p.id,p]))};
  function fitsGun(slots,p) {
    return !(p?.id==="bore" && slots.shot==="fan" || p?.id==="fan" && slots.barrel==="bore");
  }
  function gunBuild(s,slots=s.installed){
    const base=weapon[s.gear.cannon-1], mods=gunBonus(Object.values(slots));
    const hull=boats.byId[s.boatId], single=slots.barrel==="bore", fan=slots.shot==="fan";
    return {...base,single,fan,auto:!!base.auto&&!single,pierce:single||base.pierce||mods.pierce,
      count:single?1:hull.guns*(fan?3:1), damage:(base.damage+hull.power)*(1+mods.damage)*(single?hull.guns:fan?.48:1),
      range:base.range*(1+mods.range),blast:base.blast*(1+mods.blast),reload:base.reload*mods.reload};
  }
  function gunBonus(mods) {
    const sum = { damage: 0, range: 0, blast: 0, reload: 1, pierce: 0 };
    for (const id of mods || []) {
      const stats = parts[id]?.stats;
      if (!stats) continue;
      sum.damage += stats.damage || 0; sum.range += stats.range || 0; sum.blast += stats.blast || 0; sum.pierce += stats.pierce || 0;
      sum.reload *= 1 - (stats.reload || 0);
    }
    sum.reload = Math.max(0.5, sum.reload);
    return sum;
  }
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
      const item = forgeById[worn?.[slot]] || relicById[worn?.[slot]];
      if (item) for (const [stat, value] of Object.entries(item.stats)) sum[stat] = (sum[stat] || 0) + value;
    }
    // (`companion` is a species id, or a tamed boss: the pet itself or "pet:<id>".)
    const skill = companion ? companionSkill(companion) : null;
    if (skill?.stats) for (const [stat, value] of Object.entries(skill.stats)) sum[stat] = (sum[stat] || 0) + value;
    else if (skill) sum[skill.stat] += skill.value;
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
  const GROUPS_PER_SLOT = 0.6;
  // How many chunks each way of the boat's own are loaded: life (animals, hostiles, things to raise) and, a ring
  // further, scenery (islands, landmarks, lairs). The nearest unloaded chunk is never less than 1220 and 1830 away.
  const LIFE_REACH = 2, SCENERY_REACH = 3;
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
  // ---- the three strange places ---------------------------------------------------------------------------------
  // One of each to a sea: the sunken village near enough to find early, the wreckers' cove past it, and the unlit sea
  // far out, which few will ever reach. `r` is the heart of the place; the light and water turn over `blend` more.
  const REALMS = [
    { id: "village", name: "The Sunken Village", dist: 1550, turn: 0, r: 620, blend: 420, biome: "shoal" },
    { id: "frogs", name: "Frog Village", dist: 2050, turn: 1.15, r: 560, blend: 380, biome: "marsh" },
    { id: "cove", name: "Wreckers' Cove", dist: 2600, turn: 2.3, r: 600, blend: 450, biome: "marsh" },
    { id: "night", name: "The Unlit Sea", dist: 4600, turn: 4.2, r: 1100, blend: 1000, biome: "trench" },
  ];
  // What lives in each, by weight.
  const REALM_FAUNA = {
    village: [["gardenocto", 4], ["reedcaiman", 3], ["rootcroc", 1], ["pancake", 2], ["mudbaron", 2], ["lanternfrog", 3], ["mudskip", 2]],
    cove: [["bellmoss", 3], ["sumpmaw", 2], ["mirehulk", 1], ["reedgrub", 3], ["rootstalker", 2], ["slateeater", 2]],
    frogs: [],
    frogShots: [],
    frogPal: null,
    night: [["glowshark", 2], ["luremother", 1], ["gulper", 1], ["cloaksquid", 2], ["lanterncomb", 3], ["moonsaucer", 3]],
  };
  const realmCache = new Map();
  function realmsOf(seed) {
    let list = realmCache.get(seed);
    if (list) return list;
    const spin = hash(29, 31, seed ^ 0x5ea1) * TAU;
    list = REALMS.map((z) => ({ ...z, x: Math.round(PORT.x + Math.cos(spin + z.turn) * z.dist), y: Math.round(PORT.y + Math.sin(spin + z.turn) * z.dist) }));
    if (realmCache.size >= 6) realmCache.delete(realmCache.keys().next().value);
    realmCache.set(seed, list);
    return list;
  }
  const realmIn = (seed, x, y) => realmsOf(seed).find((z) => Math.hypot(z.x - x, z.y - y) < z.r) || null;

  const PREY = new Set(["shoaler", "grazer", "forager", "bottom", "drifter"]);
  // Animals of the old waters that also live in the new ones.
  const settlers = {
    marsh: ["lanternfrog", "mudskip", "spitfish", "reedcaiman", "mudbaron", "pancake", "mossjaw", "snapjaw"],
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
  // Angler strength determines the recommended level of each animal.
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

  // Distance sets the broad progression. Shelf, kelp and shoals stay productive between discoveries.
  const HOME_CALM = 1800, HOME_JOIN = 6000;
  const grounds = new Set(["shelf", "kelp", "shoal", "reef"]);
  const isGround = (biome, far) => far <= 600 || grounds.has(biome);
  function dangerBase(far) {
    if (far <= HOME_CALM) return 1 + 3 * far / HOME_CALM;
    if (far < 4600) return 4 + 8 * (far - HOME_CALM) / 2800;
    if (far < 8700) return 12 + 13 * (far - 4600) / 4100;
    return 44 - 19 * Math.exp(-(far - 8700) / 6460);
  }
  function dangerAt(biome, far) {
    const fade = clamp((far - HOME_CALM) / (HOME_JOIN - HOME_CALM), 0, 1);
    return clamp(dangerBase(far) + (WATER_SHIFT[biome] ?? 0) * fade * fade * (3 - 2 * fade), 1, MAX_LEVEL);
  }
  // Mutants grow more frequent offshore, particularly in cinder water.
  const mutantRateAt = (biome, far) => (biome === "volcano" ? 0.16 : 0.012 + 0.088 * clamp((far - 600) / 6000, 0, 1));

  // What lives at a point of a given water. `weight` sums to 1 over the species; `roles` over the roles present.
  function ecologyOf(biome, x, y) {
    const far = Math.hypot(x, y);
    const danger = dangerAt(biome, far);
    const ground = isGround(biome, far);
    const wild = clamp((far - 800) / 1200, 0, 1) * (ground ? .45 : 1);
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
        weight = Math.exp(-0.5 * gap * gap) + 0.008 * wild;
      } else {
        // At or below this place: it lives here. The animals whose own level is nearest are a little the commoner,
        // so far water is not simply near water with bigger numbers on it.
        weight = 1 / (1 + (danger - data.level) / 12);
      }
      if (data.rare || data.legend) weight *= ground ? .22 : far < 4600 ? .5 : .85;
      if (ground && (heavy(data) || data.fierce)) weight *= .45;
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
      let part = ROLE_SHARE[role] * Math.min(1, sum[role] / .16) * (WATER_BIAS[biome]?.[role] ?? 1);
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

  // ---- the waters of a seed ------------------------------------------------------------------------------------
  // Which water lies at a point, how lively it is and how piratical: all of it follows from the seed alone, so the
  // atlas below can ask without a world. Kept for the last few seeds asked about.
  const waterCache = new Map();
  function watersOf(seed) {
    const made = waterCache.get(seed);
    if (made) return made;
    const rotation = hash(11, -9, seed) * TAU;
    const outlets = ["kelp", "shoal", "current", "trench"].map((id, index) => {
      const angle = rotation + 1.5 * index + (hash(4, index, seed) - 0.5) * 0.6;
      const radius = (id === "trench" ? 1190 : 925) + hash(index, 12, seed) * 245;
      const width = id === "trench" ? 498 : 355 + hash(index, 43, seed) * 96;
      return { id, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, width };
    });
    function biomeAt(x, y) {
      const r2 = x * x + y * y;
      if (r2 < 350 * 350) return "shelf";
      for (const zone of realmsOf(seed)) if (Math.hypot(x - zone.x, y - zone.y) < zone.r + zone.blend * 0.35) return zone.biome;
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
    // of the usual life, few wrecks, no ruins). Fishing grounds have a minimum density even in quiet seas.
    function livelyAt(x, y) {
      const lively = clamp(0.3 + (noise(x / 3100, y / 3100, seed ^ 8111) - 0.3) * 2.6, 0.3, 1.35);
      return isGround(biomeAt(x, y), Math.hypot(x, y)) ? Math.max(1.05, lively) : lively;
    }
    // Pirate waters, 0 to 1: patches a few thousand across, none inside 2600 of home and full strength from 3400.
    function piracyAt(x, y) {
      const far = Math.hypot(x, y);
      return clamp((noise(x / 2300, y / 2300, seed ^ 4242) - 0.66) / 0.08, 0, 1) * clamp((far - 2600) / 800, 0, 1);
    }
    const waters = { rotation, outlets, biomeAt, livelyAt, piracyAt };
    if (waterCache.size >= 6) waterCache.delete(waterCache.keys().next().value);
    waterCache.set(seed, waters);
    return waters;
  }

  // ---- what a player of a given level can be expected to sail --------------------------------------------------
  // Boss health and the weight of a boss's blow are set against this, not against flat numbers: the keel, sail and
  // gun that level has opened, the middle of the last four hulls on offer, and half way to the best-armed of them.
  const kits = [];
  function kitAt(level) {
    level = clamp(Math.round(level) || 1, 1, MAX_LEVEL);
    if (kits[level]) return kits[level];
    const have = (kit) => gear[kit].levels.filter((item) => (item.level || 1) <= level).length;
    const hulls = boats.list.filter((boat) => !boat.spoil && boat.level <= level), recent = hulls.slice(-4);
    const mean = (key) => recent.reduce((sum, boat) => sum + boat[key], 0) / recent.length;
    const armed = hulls.reduce((best, boat) => (boat.guns * (1 + boat.power) > best.guns * (1 + best.power) ? boat : best));
    const gun = weapon[have("cannon") - 1];
    const guns = (mean("guns") + armed.guns) / 2, power = (mean("power") + armed.power) / 2;
    return (kits[level] = {
      hull: Math.round(100 + keelHull[have("keel")] + have("draft") * 12 + mean("hull")),
      dps: (gun.damage + power) * guns / gun.reload, speed: (146 + sailSpeed[have("sail")]) * mean("speed"), gun: have("cannon"),
    });
  }

  // ---- bosses: what each one does ------------------------------------------------------------------------------
  // A boss does not strike blindly. Each move paints its shape on the water first (`state.hazards`), waits `warn`
  // seconds, and only then lands. The eight kinds:
  //   slam    a circle where the boat is when it winds up (a leap carries the body there)
  //   sweep   a cone from the body toward the boat
  //   beam    a long line from the body through where the boat was; `sweep` turns it slowly once it is lit
  //   charge  a line the body really travels down
  //   rain    several small circles round the boat, landing one after another
  //   ring    a band that grows out from the body, or (`closing`) starts round the boat and shuts on it
  //   whirl   a wide circle on the body that drags the boat in while it lasts, with a core that harms
  //   spit    a few circles laid ahead of the boat's course
  // `harm` is a share of a hull of the boss's level (`kitAt`). A boss owns exactly three kinds, the three its body can
  // make; `combos[phase - 1]` lists what it may chain, and phase 1 never uses the third.
  const MOVES = {
    slam: { warn: 1.45, live: 0.25, radius: 88, harm: 0.3 },
    sweep: { warn: 1.35, live: 0.3, radius: 300, spread: 2, harm: 0.28 },
    beam: { warn: 1.25, live: 0.45, length: 640, width: 58, harm: 0.32 },
    charge: { warn: 1.3, width: 96, over: 170, reach: 600, harm: 0.34 },
    rain: { warn: 1.3, live: 0.22, radius: 48, count: 6, gap: 0.22, harm: 0.22 },
    ring: { warn: 1.35, live: 1.6, radius: 380, width: 46, harm: 0.26 },
    whirl: { warn: 1.25, live: 3.4, radius: 360, core: 96, pull: 135, harm: 0.33 },
    spit: { warn: 1.15, live: 0.25, radius: 66, count: 3, gap: 0.18, harm: 0.24 },
  };
  // Moves that reach the boat wherever it is; the rest happen round the body and are swapped for `far` when the boat is out of their reach.
  const RANGED = new Set(["slam", "beam", "charge", "rain", "spit"]);
  // Warnings get shorter as the fight goes on (by phase), and shorter again once it is enraged; never under WARN_LEAST.
  const WARN_K = [1, 0.85, 0.72], WARN_LEAST = 0.55, RAGE_AT = 0.5, RAGE_WARN = 0.8, RAGE_HARM = 1.6, RAGE_PACE = 1.6, RAGE_REST = 0.3, RAGE_STAGGER = 0.9, RAGE_GAP = 0.45;
  // What a boss's blow weighs beside the shares in `MOVES` (it was 1), and a chief's.
  const BOSS_HARM = 1.6, CHIEF_HARM = 0.9;
  // How often, by phase, a move is aimed ahead of the boat instead of at it, and the furthest ahead it will aim.
  const LEAD_ODDS = [0.25, 0.6, 0.85], LEAD_MOST = 420;
  const DASH_SECONDS = 0.6;
  // The sprint (`world.sprint(on)`, Shift held): fast paddling on a bar of breath.
  //   SPRINT_SPEED   times the boat's speed while it lasts
  //   SPRINT_DRAIN   breath a second while sprinting;  SPRINT_GAIN  breath a second coming back
  //   SPRINT_REST    seconds after stopping before any comes back
  //   SPRINT_SPENT   share of SPRINT_GAIN while winded (the bar ran dry); winded lasts until the bar is over SPRINT_BACK of full
  //   SPRINT_MAX     the bar at level 1 with no keel; SPRINT_KEEL more for each keel, SPRINT_TEN more for every ten levels
  //   SPRINT_YANK    what a yank on a hauled animal costs
  // `world.dash()` is kept as a sprint of DASH_SECONDS.
  const SPRINT_SPEED = 1.6, SPRINT_DRAIN = 22, SPRINT_GAIN = 14, SPRINT_REST = 1, SPRINT_SPENT = 0.6, SPRINT_BACK = 0.3, SPRINT_MAX = 100, SPRINT_KEEL = 10, SPRINT_TEN = 5,
    SPRINT_YANK = 25;
  // Solid things. The boat is a circle of BOAT_R. A ship is a capsule along its heading: SHIP_BEAM of its size to a side
  // (never under SHIP_LEAST) and half its size from middle to bow; the trader is a circle of TRADER_R of its size.
  // A big animal that is up (BIG_SIZE or more, `shown` over BIG_SHOWN) is a soft capsule of BIG_BEAM of its size.
  //   BUMP_SPEED  the closing speed under which a touch is not worth an event;  BUMP_EVERY  seconds between bumps on one thing
  //   BUMP_FAST   the boat's own speed into a hostile hull above which it costs hull: BUMP_HARM of the hull at that speed,
  //               in proportion above it, never more than BUMP_MOST
  //   SOFT_PUSH   how fast (a second, plus three times the overlap) an animal eases the boat off itself
  const BOAT_R = 12, SHIP_BEAM = 0.17, SHIP_LEAST = 11, TRADER_R = 0.3, BIG_SIZE = 110, BIG_SHOWN = 0.5, BIG_BEAM = 0.14, BIG_HALF = 0.3,
    BUMP_SPEED = 25, BUMP_EVERY = 0.6, BUMP_FAST = 150, BUMP_HARM = 0.03, BUMP_MOST = 0.07, SOFT_PUSH = 40;
  // Seconds between the moves of a combo, seconds of rest after the stagger, by phase.
  const COMBO_GAP = [0.5, 0.4, 0.3], COMBO_REST = [1.1, 0.8, 0.5];
  const STAGGER = 2, STAGGER_HURT = 1.5, MERCY = 0.9, BOSS_ARMOR_CAP = 0.4;
  // A boss fights in its lair. It walks no further than BOSS_TETHER from where it sleeps, a charge or a leap may carry
  // it to BOSS_LUNGE, and it gives up and sleeps again when the boat is BOSS_LEASH from it or BOSS_HOME from the lair.
  const BOSS_TETHER = 420, BOSS_LUNGE = 560, BOSS_LEASH = 900, BOSS_HOME = 1000;
  const SHALLOWS = ["shelf", "kelp", "shoal", "reef", "marsh", "mangrove"];
  const BOSSES = {
    // Stone golem: a fist, an arm, and the burning oil from its bowl.
    hundredth: { lair: "watchers", water: SHALLOWS, ring: 1, secs: 80, pace: 30, keep: 170, far: "slam",
      moves: { slam: { radius: 94, warn: 1.5, harm: 0.32 }, sweep: { spread: 1.9, radius: 290, warn: 1.4 }, rain: { count: 6, radius: 50 } },
      combos: [[["slam"], ["sweep"]], [["slam", "sweep"], ["rain"], ["slam", "slam"]], [["slam", "slam", "sweep"], ["rain", "slam"], ["sweep", "rain"]]] },
    // White serpent: it lunges through the boat, coils a ring round it and shuts it, and breathes a white line.
    keptone: { lair: "gate", water: ["ice", "volcano", "canyon", "kelp", "reef"], ring: 2, secs: 100, pace: 96, keep: 250, far: "charge",
      moves: { charge: { width: 88, warn: 1.4, harm: 0.3 }, ring: { closing: true, radius: 250, width: 50, warn: 1.5, live: 1.5, harm: 0.26 }, beam: { length: 660, width: 58, warn: 1.35, harm: 0.28 } },
      combos: [[["charge"], ["ring"]], [["charge", "charge"], ["ring", "beam"], ["beam", "charge"]], [["charge", "beam", "charge"], ["ring", "charge"], ["beam", "ring", "beam"]]] },
    // City machine: a turning lamp that burns, a piston foot, and mortars.
    custodian: { lair: "metropolis", water: ["trench", "current"], ring: 2, secs: 105, pace: 22, keep: 260, far: "beam",
      moves: { beam: { sweep: 0.5, live: 2.2, length: 700, width: 54, warn: 1.3, harm: 0.3 }, slam: { radius: 98, harm: 0.33 }, rain: { count: 7, radius: 52, warn: 1.25 } },
      combos: [[["beam"], ["slam"]], [["slam", "beam"], ["rain"], ["slam", "slam"]], [["rain", "beam"], ["slam", "slam", "beam"], ["beam", "rain", "slam"]]] },
    // The only kraken: arms that come down, an arm that sweeps, and a wave of ink.
    knotmother: { lair: "bones", water: ["trench", "current"], ring: 1, secs: 85, pace: 34, keep: 190, far: "slam",
      moves: { slam: { radius: 84, warn: 1.4, harm: 0.28 }, sweep: { spread: 2.4, radius: 290, warn: 1.4, harm: 0.27 }, ring: { radius: 380 } },
      combos: [[["slam"], ["sweep"]], [["slam", "slam"], ["sweep", "slam"], ["ring"]], [["slam", "slam", "slam"], ["sweep", "ring"], ["ring", "slam", "sweep"]]] },
    // Seven heads: they spit ahead of the boat, sweep the water with their necks, and one of them lunges.
    hydra: { lair: "hydranest", water: ["trench", "current"], ring: 2, secs: 95, pace: 40, keep: 230, far: "spit",
      moves: { spit: { count: 3 }, sweep: { spread: 2.2, radius: 320 }, charge: { width: 80, reach: 520, harm: 0.32 } },
      combos: [[["spit"], ["sweep"]], [["spit", "sweep"], ["charge"], ["spit", "spit"]], [["spit", "charge", "sweep"], ["charge", "charge"], ["sweep", "spit", "spit"]]] },
    // Colossal crab: a claw brought down, a claw swung, and a sideways run.
    gravecrab: { lair: "reefthrone", water: ["reef", "shelf", "shoal"], ring: 1, secs: 80, pace: 44, keep: 180, far: "slam",
      moves: { slam: { radius: 98, harm: 0.32 }, sweep: { spread: 2, radius: 270, warn: 1.3, harm: 0.29 }, charge: { width: 116, warn: 1.35, harm: 0.35, side: true } },
      combos: [[["slam"], ["sweep"]], [["slam", "sweep"], ["charge"], ["sweep", "sweep"]], [["charge", "slam"], ["slam", "sweep", "charge"], ["charge", "charge"]]] },
    // Turtle with a house: it turns and the sea turns with it, a flipper comes down, and the shell drops and sends a wave out.
    hearthback: { lair: "hearthisle", water: ["kelp", "shelf", "mangrove"], ring: 1, secs: 90, pace: 26, keep: 200, far: "slam",
      moves: { whirl: { radius: 360, core: 100 }, slam: { radius: 100, warn: 1.5 }, ring: { radius: 400, width: 48, warn: 1.45, live: 1.7 } },
      combos: [[["slam"], ["whirl"]], [["slam", "slam"], ["whirl"], ["ring"]], [["whirl", "ring"], ["slam", "ring"], ["slam", "slam", "whirl"]]] },
    // Giant nautilus: a jet from its siphon, ink spat ahead, and a spin that draws the boat in.
    spiralking: { lair: "spiralpit", water: ["canyon", "trench"], ring: 2, secs: 95, pace: 36, keep: 260, far: "beam",
      moves: { beam: { length: 680, width: 62 }, spit: { count: 3, radius: 68 }, whirl: { radius: 340, core: 92, pull: 140, live: 3.2 } },
      rage: { beam: { sweep: 0.45, live: 2 } },
      combos: [[["beam"], ["spit"]], [["spit", "beam"], ["whirl"], ["beam", "beam"]], [["whirl", "beam"], ["spit", "beam", "spit"], ["beam", "whirl"]]] },
    // The frog swordsman of the village: a dash with the blade out, a wide slice, and a leaping cut from above.
    lilyking: { village: true, lair: "lilycourt", water: ["marsh", "mangrove"], ring: 1, secs: 75, pace: 24, keep: 220, far: "charge",
      moves: { charge: { width: 74, warn: 1.15, reach: 520, over: 130, harm: 0.3 }, sweep: { spread: 2.3, radius: 250, warn: 1.1, harm: 0.27 }, slam: { leap: true, hop: 460, radius: 96, warn: 1.35, harm: 0.32 } },
      combos: [[["charge"], ["sweep"]], [["charge", "sweep"], ["sweep", "sweep"], ["slam", "sweep"]], [["charge", "charge", "sweep"], ["slam", "charge"], ["sweep", "slam", "charge"]]] },
    // Pale wader: a leg stamped down, a leg scythed round, and whatever it shakes off itself.
    palewalker: { lair: "walkerfield", water: ["shoal", "ice"], ring: 2, secs: 90, pace: 52, keep: 210, far: "slam",
      moves: { slam: { radius: 80, warn: 1.3, harm: 0.29 }, sweep: { spread: 2.6, radius: 280 }, rain: { count: 8, radius: 46, warn: 1.25 } },
      combos: [[["slam"], ["sweep"]], [["slam", "slam"], ["rain"], ["sweep", "slam"]], [["slam", "slam", "slam"], ["rain", "sweep"], ["sweep", "slam", "rain"]]] },
    // Ice-winged leviathan: a long swoop, a breath that walks across the water, and icicles off its wings.
    frostwing: { lair: "frostnest", water: ["ice"], ring: 2, secs: 100, pace: 110, keep: 300, far: "charge",
      moves: { charge: { width: 120, warn: 1.3, reach: 700 }, beam: { sweep: 0.45, live: 2, length: 680, warn: 1.3, harm: 0.3 }, rain: { count: 9, radius: 46, warn: 1.2 } },
      combos: [[["charge"], ["rain"]], [["charge", "rain"], ["beam"], ["charge", "charge"]], [["beam", "charge"], ["rain", "charge", "rain"], ["charge", "beam"]]] },
    // ---- eighteen more. Each has its own timings: read the warn of each move. `weather` is what the sky does over its lair.
    kunwhale: { lair: "bones", water: ["current"], ring: 2, secs: 110, pace: 60, keep: 300, far: "charge",
      moves: { charge: { width: 140, warn: 1.6, reach: 720, harm: 0.36 }, ring: { radius: 420, width: 54, warn: 1.5, live: 1.8 }, slam: { radius: 120, warn: 1.7, harm: 0.34 }, whirl: { radius: 380, core: 100, warn: 1.4 } },
      combos: [[["charge"], ["ring"]], [["charge", "ring"], ["slam"], ["whirl"]], [["charge", "whirl", "ring"], ["slam", "whirl"], ["ring", "slam", "charge"]]] },
    taotiemaw: { lair: "spiralpit", water: ["canyon"], ring: 2, secs: 95, pace: 24, keep: 240, far: "spit",
      moves: { whirl: { radius: 400, core: 110, pull: 150, warn: 1.2, live: 3.6 }, sweep: { spread: 1.4, radius: 360, warn: 1.2, harm: 0.31 }, spit: { count: 4, radius: 70, warn: 1.1 } },
      combos: [[["whirl"], ["sweep"]], [["whirl", "sweep"], ["spit"], ["whirl", "whirl"]], [["whirl", "spit", "sweep"], ["spit", "whirl"], ["sweep", "spit", "whirl"]]] },
    lanternwidow: { lair: "hydranest", water: ["trench"], ring: 2, secs: 100, pace: 48, keep: 250, far: "beam",
      moves: { beam: { sweep: 0.5, live: 2.1, length: 660, width: 50, warn: 1.2 }, spit: { count: 3, radius: 60, warn: 1.0 }, charge: { width: 90, warn: 1.15, reach: 560 } },
      combos: [[["beam"], ["spit"]], [["beam", "spit"], ["charge"], ["beam", "beam"]], [["beam", "charge", "spit"], ["charge", "beam"], ["spit", "charge", "beam"]]] },
    bellmother: { lair: "bones", water: ["kelp","current"], ring: 1, secs: 85, pace: 22, keep: 210, far: "rain",
      moves: { ring: { radius: 400, width: 50, warn: 1.55, live: 1.9 }, rain: { count: 7, radius: 48, warn: 1.35 }, slam: { radius: 96, warn: 1.5 } },
      combos: [[["ring"], ["rain"]], [["ring", "rain"], ["slam"], ["ring", "ring"]], [["ring", "slam", "rain"], ["slam", "ring"], ["rain", "slam", "ring"]]] },
    thousandeyes: { lair: "reefthrone", water: ["reef","shoal"], ring: 1, secs: 80, pace: 90, keep: 220, far: "charge",
      moves: { charge: { width: 110, warn: 1.25, reach: 640, harm: 0.3 }, rain: { count: 9, radius: 44, warn: 1.2, gap: 0.16 }, whirl: { radius: 330, core: 90, pull: 125, warn: 1.3, live: 3 } },
      combos: [[["charge"], ["rain"]], [["charge", "rain"], ["whirl"], ["charge", "charge"]], [["charge", "whirl", "rain"], ["whirl", "charge"], ["rain", "whirl", "charge"]]] },
    stormroc: { lair: "walkerfield", water: ["current","shelf","shoal"], ring: 2, secs: 105, pace: 120, keep: 320, far: "charge", weather: "storm",
      moves: { charge: { width: 130, warn: 1.2, reach: 760, harm: 0.35 }, rain: { count: 8, radius: 50, warn: 1.05 }, beam: { length: 700, width: 60, warn: 1.15 }, ring: { radius: 400, width: 48, warn: 1.3, live: 1.5 } },
      combos: [[["charge"], ["rain"]], [["charge", "rain"], ["beam"], ["ring"]], [["charge", "ring", "rain"], ["beam", "ring"], ["rain", "beam", "charge"]]] },
    boneferry: { lair: "bones", water: ["trench","current"], ring: 2, secs: 100, pace: 46, keep: 260, far: "beam",
      moves: { beam: { length: 620, width: 70, warn: 1.4 }, rain: { count: 6, radius: 54, warn: 1.4 }, charge: { width: 124, warn: 1.5, reach: 600, harm: 0.36 } },
      combos: [[["beam"], ["rain"]], [["beam", "rain"], ["charge"], ["beam", "beam"]], [["beam", "charge", "rain"], ["charge", "beam"], ["rain", "charge", "beam"]]] },
    inkempress: { lair: "hydranest", water: ["kelp","current"], ring: 2, secs: 95, pace: 50, keep: 250, far: "spit",
      moves: { spit: { count: 4, radius: 72, warn: 1.1 }, sweep: { spread: 2.5, radius: 310, warn: 1.3 }, ring: { radius: 360, width: 60, warn: 1.3, live: 1.6 }, whirl: { radius: 340, core: 94, warn: 1.25, live: 3.2 } },
      combos: [[["spit"], ["sweep"]], [["spit", "sweep"], ["ring"], ["whirl"]], [["spit", "whirl", "sweep"], ["ring", "whirl"], ["sweep", "ring", "spit"]]] },
    mirrorkoi: { lair: "lilycourt", water: ["marsh","shelf"], ring: 2, secs: 90, pace: 104, keep: 240, far: "charge",
      moves: { charge: { width: 84, warn: 1.1, reach: 620, harm: 0.3 }, beam: { length: 640, width: 46, warn: 1.05, harm: 0.29 }, ring: { closing: true, radius: 260, width: 46, warn: 1.4, live: 1.5 } },
      combos: [[["charge"], ["beam"]], [["charge", "beam"], ["ring"], ["charge", "charge"]], [["charge", "ring", "beam"], ["ring", "charge"], ["beam", "ring", "charge"]]] },
    wreckbearer: { lair: "bones", water: ["trench", "current"], ring: 2, secs: 110, pace: 30, keep: 250, far: "rain",
      moves: { sweep: { spread: 2.6, radius: 340, warn: 1.4, harm: 0.33 }, rain: { count: 8, radius: 50, warn: 1.3 }, slam: { radius: 112, warn: 1.6, harm: 0.37 } },
      combos: [[["sweep"], ["rain"]], [["sweep", "rain"], ["slam"], ["sweep", "sweep"]], [["sweep", "slam", "rain"], ["rain", "slam"], ["slam", "sweep", "rain"]]] },
    hulkclaw: { lair: "reefthrone", water: ["reef", "shelf", "shoal", "kelp"], ring: 1, secs: 95, pace: 46, keep: 210, far: "spit",
      moves: { charge: { width: 120, warn: 1.3, reach: 560, harm: 0.34 }, spit: { count: 5, radius: 56, warn: 1.1, gap: 0.16 }, ring: { radius: 400, width: 54, warn: 1.55, live: 1.8 } },
      combos: [[["charge"], ["spit"]], [["charge", "spit"], ["ring"], ["charge", "charge"]], [["charge", "ring", "spit"], ["ring", "charge"], ["spit", "ring", "charge"]]] },
    tidepaladin: { lair: "watchers", water: SHALLOWS, ring: 1, secs: 80, pace: 54, keep: 180, far: "charge",
      moves: { sweep: { spread: 1.9, radius: 280, warn: 1.25, harm: 0.3 }, charge: { width: 90, warn: 1.2, reach: 520, harm: 0.3 }, slam: { leap: true, hop: 420, radius: 96, warn: 1.45, harm: 0.33 } },
      combos: [[["sweep"], ["charge"]], [["sweep", "charge"], ["slam"], ["sweep", "sweep"]], [["sweep", "slam", "charge"], ["slam", "sweep"], ["charge", "slam", "sweep"]]] },
    lanternwarden: { lair: "spiralpit", water: ["trench", "canyon"], ring: 2, secs: 105, pace: 70, keep: 260, far: "beam",
      moves: { charge: { width: 130, warn: 1.35, reach: 700, harm: 0.36 }, beam: { length: 700, width: 64, warn: 1.3, harm: 0.32 }, whirl: { radius: 360, core: 110, pull: 130, warn: 1.3, live: 3.2 } },
      combos: [[["charge"], ["beam"]], [["charge", "beam"], ["whirl"], ["charge", "charge"]], [["charge", "whirl", "beam"], ["whirl", "charge"], ["beam", "whirl", "charge"]]] },
    reefcolossus: { lair: "reefthrone", water: ["reef"], ring: 1, secs: 90, pace: 20, keep: 190, far: "slam",
      moves: { slam: { radius: 110, warn: 1.65, harm: 0.35 }, sweep: { spread: 2.2, radius: 300, warn: 1.5 }, rain: { count: 6, radius: 56, warn: 1.45 } },
      combos: [[["slam"], ["sweep"]], [["slam", "sweep"], ["rain"], ["slam", "slam"]], [["slam", "rain", "sweep"], ["rain", "slam"], ["sweep", "rain", "slam"]]] },
    rimefang: { lair: "frostnest", water: ["ice"], ring: 2, secs: 95, pace: 124, keep: 290, far: "charge",
      moves: { charge: { width: 100, warn: 1.15, reach: 680, harm: 0.36 }, sweep: { spread: 1.6, radius: 300, warn: 1.2, harm: 0.31 }, rain: { count: 7, radius: 46, warn: 1.25 } },
      combos: [[["charge"], ["sweep"]], [["charge", "sweep"], ["rain"], ["charge", "charge"]], [["charge", "rain", "sweep"], ["rain", "charge"], ["sweep", "rain", "charge"]]] },
    xuanwu: { lair: "hearthisle", water: ["volcano"], ring: 2, secs: 110, pace: 24, keep: 230, far: "slam",
      moves: { slam: { radius: 108, warn: 1.55, harm: 0.34 }, beam: { sweep: 0.4, live: 2.2, length: 660, width: 56, warn: 1.35 }, ring: { radius: 400, width: 52, warn: 1.5, live: 1.8 }, rain: { count: 7, radius: 52, warn: 1.3 } },
      combos: [[["slam"], ["beam"]], [["slam", "beam"], ["ring"], ["rain"]], [["slam", "rain", "beam"], ["ring", "rain"], ["beam", "ring", "slam"]]] },
    drownedking: { lair: "watchers", water: ["trench"], ring: 2, secs: 110, pace: 28, keep: 240, far: "beam",
      moves: { slam: { radius: 100, warn: 1.4, harm: 0.35 }, sweep: { spread: 2.1, radius: 320, warn: 1.3, harm: 0.3 }, beam: { length: 680, width: 60, warn: 1.3 }, rain: { count: 6, radius: 50, warn: 1.3 } },
      combos: [[["slam"], ["sweep"]], [["slam", "sweep"], ["beam"], ["rain"]], [["slam", "rain", "sweep"], ["beam", "rain"], ["sweep", "beam", "slam"]]] },
    teethchoir: { lair: "hydranest", water: ["trench"], ring: 2, secs: 95, pace: 56, keep: 230, far: "spit",
      moves: { spit: { count: 5, radius: 60, warn: 1.0, gap: 0.14 }, sweep: { spread: 2.8, radius: 300, warn: 1.2 }, charge: { width: 86, warn: 1.1, reach: 540 } },
      combos: [[["spit"], ["sweep"]], [["spit", "sweep"], ["charge"], ["spit", "spit"]], [["spit", "charge", "sweep"], ["charge", "spit"], ["sweep", "charge", "spit"]]] },
    hermitcathedral: { lair: "spiralpit", water: ["canyon", "shelf"], ring: 2, secs: 105, pace: 26, keep: 200, far: "slam",
      moves: { slam: { radius: 116, warn: 1.7, harm: 0.36 }, charge: { width: 130, warn: 1.5, harm: 0.36, side: true }, ring: { radius: 420, width: 56, warn: 1.6, live: 1.9 } },
      combos: [[["slam"], ["charge"]], [["slam", "charge"], ["ring"], ["slam", "slam"]], [["slam", "ring", "charge"], ["ring", "slam"], ["charge", "ring", "slam"]]] },
    theveil: { lair: "gate", water: ["trench"], ring: 2, secs: 110, pace: 30, keep: 270, far: "beam",
      moves: { ring: { closing: true, radius: 280, width: 54, warn: 1.45, live: 1.6 }, whirl: { radius: 380, core: 104, pull: 145, warn: 1.2, live: 3.6 }, beam: { length: 700, width: 52, warn: 1.2 }, rain: { count: 8, radius: 46, warn: 1.2 } },
      combos: [[["ring"], ["whirl"]], [["ring", "whirl"], ["beam"], ["rain"]], [["ring", "rain", "whirl"], ["beam", "rain"], ["whirl", "beam", "ring"]]] },
    rootmother: { lair: "lilycourt", water: ["mangrove"], ring: 1, secs: 85, pace: 18, keep: 200, far: "slam",
      moves: { sweep: { spread: 2.4, radius: 320, warn: 1.45 }, slam: { radius: 92, warn: 1.45, harm: 0.3 }, rain: { count: 8, radius: 46, warn: 1.35 } },
      combos: [[["sweep"], ["slam"]], [["sweep", "slam"], ["rain"], ["sweep", "sweep"]], [["sweep", "rain", "slam"], ["rain", "sweep"], ["slam", "rain", "sweep"]]] },
    mooneel: { lair: "spiralpit", water: ["kelp","current"], ring: 2, secs: 90, pace: 100, keep: 270, far: "beam",
      moves: { beam: { sweep: 0.55, live: 2, length: 720, width: 50, warn: 1.25 }, charge: { width: 82, warn: 1.2, reach: 660 }, ring: { radius: 380, width: 44, warn: 1.3, live: 1.5 } },
      combos: [[["beam"], ["charge"]], [["beam", "charge"], ["ring"], ["beam", "beam"]], [["beam", "ring", "charge"], ["ring", "beam"], ["charge", "ring", "beam"]]] },
  };
  const bossIds = Object.keys(BOSSES);
  for (const id of bossIds) {
    BOSSES[id].kinds = Object.keys(BOSSES[id].moves);
    // Even fresh, it sometimes chains the two things it opens with.
    const [first, second] = BOSSES[id].combos[0];
    BOSSES[id].combos[0] = [first, second, [first[0], second[0]]];
  }
  // The worm (see `maintainWorm`): not one of the bosses the atlas deals. Its back arches over the boat and comes
  // down along a line (`beam`, drawn as "arch"), its maw lunges in a cone (`sweep`, "maw"), and a hump slammed down
  // sends a ring out (`ring`, "slam"). A mark carries the name in `as`.
  BOSSES.abyssworm = { lair: "graveyard", water: [], ring: 9, secs: 130, pace: 30, keep: 260, far: "beam",
    moves: { beam: { length: 780, width: 96, warn: 1.5, live: 0.5, harm: 0.34 }, sweep: { spread: 1.1, radius: 430, warn: 1.35, harm: 0.32 }, ring: { radius: 430, width: 56, warn: 1.4, live: 1.7, harm: 0.27 } },
    names: { beam: "arch", sweep: "maw", ring: "slam" },
    combos: [[["beam"], ["sweep"], ["beam", "sweep"]], [["beam", "sweep"], ["ring"], ["beam", "beam"]], [["beam", "ring", "sweep"], ["sweep", "sweep"], ["ring", "beam"]]] };
  BOSSES.abyssworm.kinds = Object.keys(BOSSES.abyssworm.moves);
  // The graveyard: its radius, how far from the mooring the first one lies, how far out the rest begin, the size of
  // the squares they are dealt in and how many squares in a hundred hold one.
  const GRAVE_R = 900, GRAVE_FIRST = 7500, GRAVE_FAR = 8900, GRAVE_CELL = 4200, GRAVE_RATE = 0.13;
  // The worm: its length (never seen whole); seconds between humps (least, most), to rise, to sink; how many are up
  // at once; which hump wakes it; a hump's radius (least, most) and the share of it that is solid; seconds the head
  // takes to come up; seconds a bump brings the next hump forward to; levels over the water's boss level.
  const WORM_LEN = 2400, HUMP_EVERY = [6, 9], HUMP_RISE = 3, HUMP_SINK = 3.5, HUMP_MOST = 7, HUMP_WAKE = 5, HUMP_R = [60, 120], HUMP_SOLID = 0.8, HUMP_HARD = 0.55,
    HEAD_RISE = 2.5, HUMP_HURRY = 1.5, WORM_OVER = 4;
  // The eye under the boat: seconds to open and to shut, how fast it follows (a second), and its size beside the body.
  const GAZE_OPEN = 3, GAZE_SHUT = 0.7, GAZE_FOLLOW = 0.8, GAZE_SIZE = [300, 600];
  // ---- wreckage and things adrift -------------------------------------------------------------------------------------
  // A ship that goes down leaves its goods on the water: this many pieces (least, most), scattered WRECK_NEAR to
  // WRECK_FAR from where it sank, drifting at WRECK_DRIFT a second, gone after WRECK_SECONDS. The big ones leave a chest.
  const WRECK_PIECES = { raider: [2, 3], corsair: [4, 5], flagship: [7, 9], fort: [5, 6] }, WRECK_CHEST = { flagship: true, fort: true }, WRECK_ITEM = { raider: 0.15, corsair: 0.35, flagship: 1, fort: 1 };
  const WRECK_NEAR = 60, WRECK_FAR = 140, WRECK_DRIFT = [3, 9], WRECK_SECONDS = 90;
  // Things adrift: dealt this far from the boat (ahead of it when it is under way), one every FLOTSAM_EVERY seconds
  // until FLOTSAM_MOST are about (quiet water, lively water); one left more than FLOTSAM_GONE behind is forgotten.
  const FLOTSAM_NEAR = [380, 560], FLOTSAM_EVERY = [15, 30], FLOTSAM_MOST = [3, 4], FLOTSAM_GONE = 750, LABEL_MOST = 24;
  // ---- recruits -----------------------------------------------------------------------------------------------------
  // Up to ALLY_MAX craft and animals sail with the boat until it is wrecked (`state.allies`), apart from the one
  // companion. Each is won by an errand (`state.errand`). Five kinds, one skill each. `hull` is its health as a share
  // of a boat's hull at its level; `back` and `side` are its station behind the stern.
  const ALLY_MAX = 3;
  const ALLY_KINDS = {
    angler: { skill: "shoot", species: "rivalangler", hull: 0.5, errand: "hunt", back: 80, side: 70, ask: "Land two of what I name, where I can watch, and I will fish in your wake instead of against you." },
    mapmaker: { skill: "scout", species: "mapmaker", hull: 0.35, errand: "escort", back: -240, side: 0, ask: "There is a sounding I cannot reach alone. See me there, and my charts sail with you." },
    ferryman: { skill: "heal", species: "ferryman", hull: 0.45, errand: "fetch", back: 60, side: -70, ask: "The shrine's lamp bottle has slipped its mooring. Bring it back and I will tend your hull." },
    tinker: { skill: "carry", species: "tinker", hull: 0.7, errand: "fetch", back: 130, side: 0, ask: "A crate of mine went over the side. Fetch it, and my barge carries for you." },
    animal: { skill: "ram", hull: 0.9, errand: "rescue", back: 20, side: 110, ask: "" },
  };
  // What each skill does. shoot: a light gun at the nearest enemy in `range` every `every` seconds, `harm` of a
  // level's guns for a second. ram: charges an enemy in `range` and strikes it. heal: mends the hull and the others
  // by `mend` of their whole a second. scout: sails ahead and puts a mark on the chart every `every` seconds. carry:
  // every stack of things to use holds `stack` more, and it brings in what is adrift within `range`.
  const ALLY_SKILLS = {
    shoot: { name: "Gun", text: "Fires on the nearest enemy.", range: 340, every: 2.4, harm: 0.5 },
    ram: { name: "Ram", text: "Charges an enemy and strikes it.", range: 420, every: 4.5, harm: 1.4, risk: 1.5 },
    heal: { name: "Mender", text: "Mends your hull and the fleet.", mend: 0.004, fleet: 0.01 },
    scout: { name: "Scout", text: "Sails ahead and marks the chart.", every: 90, reach: 4600 },
    carry: { name: "Carrier", text: "Every stack holds two more; it brings in what is adrift.", stack: 2, range: 320 },
  };
  // A mark on the water takes ALLY_MARK of what it would take of the boat's hull; it sees three marks in four coming
  // (ALLY_WARY) and gets out from under those; after one lands on it the rest pass over it for ALLY_MERCY seconds.
  // How often something near an enemy is hit (seconds, least and most), how much of its health a hit takes, how long
  // out of danger before it mends itself and how fast; an errand's time limit; how long a net takes to cut; how often
  // an animal is found in a net (seconds, least and most) and the first time.
  const ALLY_HIT = [2.5, 4.5], ALLY_HARM = 0.09, ALLY_MARK = 0.3, ALLY_WARY = 0.75, ALLY_MERCY = 6, ALLY_CALM = 10, ALLY_MEND = 0.006, ERRAND_SECONDS = 300, RESCUE_SECONDS = 4, SNARE_EVERY = [420, 720], SNARE_FIRST = 240;
  // What it says when a mark lands on the hull.
  const BLOW_TEXT = { haul: "turned on the rope and rammed the hull", slam: "came down on the hull", sweep: "swept the boat aside", beam: "burned across the deck", charge: "went through the boat", rain: "fell on the deck", ring: "broke over the boat", whirl: "ground the hull", spit: "burst against the hull" };
  const the = (data) => (/^(The|Mod) /.test(data.name) ? data.name : "The " + data.name);
  // A boss is as strong as the water it sleeps in: five levels over the danger of the place, never under 14.
  const bossLevelAt = (biome, far) => clamp(Math.round(dangerAt(biome, far)) + 5, 14, MAX_LEVEL);
  // Four tiers (owner's ladder): alphas of the near seas 10 to 25, the middle seas 25 to 35, the far seas 35 to 45,
  // and the last few at 50. Inside its band a boss is as strong as the water it sleeps in.
  const BOSS_BANDS = [[10, 25], [25, 35], [35, 45], [50, 50]];
  const BOSS_TIER = { hundredth: 0, gravecrab: 0, hearthback: 0, lilyking: 0, thousandeyes: 0, reefcolossus: 0, rootmother: 0, bellmother: 0, knotmother: 0,
    palewalker: 1, hydra: 1, spiralking: 1, mirrorkoi: 1, inkempress: 1, mooneel: 1, hermitcathedral: 1, stormroc: 1, taotiemaw: 1,
    frostwing: 2, rimefang: 2, kunwhale: 2, lanternwidow: 2, boneferry: 2, xuanwu: 2, teethchoir: 2, custodian: 2,
    keptone: 3, drownedking: 3, theveil: 2, abyssworm: 2, tidepaladin: 0, hulkclaw: 1, wreckbearer: 2, lanternwarden: 2 };
  const TOP_BOSS_RATE = 0.12;
  // How far a pirate follows from its beat; how close two great beasts stand before they shove, and how often.
  const PIRATE_ROAM = 900, RIVAL_ROOM = 70, RIVAL_CLASH = 3.5;
  // The most levels over the player each kind is met at, and the hunts that keep something in reach.
  const LEVEL_OVER = { animal: 4, alpha: 3, pirate: 4, boss: 5 };
  const HUNT_FROM = { alpha: 3, boss: 6 }, HUNT_REST = { alpha: 120, boss: 360 }, HUNT_NEAR = 520, HUNT_HOME = 700, HUNT_LOSE = 2200;
  const bossBand = (id) => BOSS_BANDS[BOSS_TIER[id] ?? 1];
  // Where each tier lives, by distance from home, and the level inside the band by how far along that stretch it is.
  const BOSS_REACH = [[3000, 8700], [8100, 11900], [11300, 16000], [15700, 30000]];
  const bossTierAt = (far) => (far < 8700 ? 0 : far < 11900 ? 1 : far < 15700 ? 2 : 3);
  const bossLevelFor = (id, biome, far) => { const tier = BOSS_TIER[id] ?? 1, [lo, hi] = BOSS_BANDS[tier], [a, b] = BOSS_REACH[tier];
    return Math.round(lo + (hi - lo) * clamp((far - a) / (b - a), 0, 1) * 0.85 + (WATER_SHIFT[biome] > 0 ? (hi - lo) * 0.15 : 0)); };
  // Health: `secs` seconds of a hull of its level firing without a pause, times BOSS_TOUGH. In a real fight the
  // stagger bonus and the companion take some of it off and dodging puts some back; it comes out at 60 to 120 seconds.
  const BOSS_TOUGH = 2.1; // it was 0.85: two and a half times the health
  const bossHealth = (id, level) => Math.max(60, Math.round(kitAt(level).dps * (BOSSES[id]?.secs ?? 85) * BOSS_TOUGH / 10) * 10);
  // The table the interface and the tests read: for each boss its lair, waters, moves and combos.
  const bossTable = Object.fromEntries(bossIds.map((id) => [id, { id, lair: BOSSES[id].lair, water: BOSSES[id].water, ring: BOSSES[id].ring, kinds: BOSSES[id].kinds,
    moves: Object.fromEntries(BOSSES[id].kinds.map((kind) => [kind, { ...MOVES[kind], ...BOSSES[id].moves[kind] }])), rage: BOSSES[id].rage || null, combos: BOSSES[id].combos, weather: BOSSES[id].weather || null, name: legacySpecies[id].name, level: bossBand(id)[0], band: bossBand(id), tier: (BOSS_TIER[id] ?? 1) + 1, secs: BOSSES[id].secs }]));

  // ---- how hard a thing is: levels -------------------------------------------------------------------------------
  // Level matters in every fight. For each level a boss, a chief or a pirate is above the player its blows do 6% more
  // and the ship's gun does 4% less to it (never under 40%). Below the player its blows are softer and the gun does 30%
  // more for every level, so something far under you goes down fast.
  const EDGE_HARM = 0.06, EDGE_GUN = 0.04, EDGE_HARM_RANGE = [0.15, 2.5], EDGE_GUN_RANGE = [0.4, 6], EDGE_OVER = 0.3;
  const levelEdge = (foe, me) => ({ harm: clamp(1 + (foe - me) * EDGE_HARM, EDGE_HARM_RANGE[0], EDGE_HARM_RANGE[1]), gun: clamp(1 - (foe - me) * (me > foe ? EDGE_OVER : EDGE_GUN), EDGE_GUN_RANGE[0], EDGE_GUN_RANGE[1]) });
  // The colour of a name beside the player's level: grey five or more under (it runs, and pays a fifth), amber three
  // to five over, red six or more over (it leaves the boat alone until it is touched).
  const THREAT_UNDER = 5, THREAT_AMBER = 3, THREAT_RED = 6, XP_UNDER_SHARE = 0.3;
  const threatOf = (foe, me) => (foe - me <= -THREAT_UNDER ? "grey" : foe - me >= THREAT_RED ? "red" : foe - me >= THREAT_AMBER ? "amber" : "even");
  // One named rank to every ten levels.
  const RANKS = ["Reed Hand", "Lamplighter", "Tide Reader", "Deep Warden", "Keeper of the Hush"];
  const rankOf = (level) => { const rank = clamp(Math.ceil((Math.round(level) || 1) / 10), 1, RANKS.length); return { rank, name: RANKS[rank - 1], from: rank * 10 - 9, to: rank * 10 }; };
  // Experience. A catch is worth more the higher its level (`XP_PER_LEVEL` a level) and less each time the same
  // species is landed again, down to `VARIETY_FLOOR` by the tenth; the first of anything pays extra.
  const XP_PER_LEVEL = 0.14, VARIETY_STEP = 0.05, VARIETY_FLOOR = 0.65, FIRST_CLEAR = 2;
  const varietyOf = (before) => Math.max(VARIETY_FLOOR, 1 - VARIETY_STEP * before);

  // ---- pirates ---------------------------------------------------------------------------------------------------
  // A pirate is as strong as the water it sails: so many levels over (or under) the danger of the place, so many
  // seconds of a matching hull's fire to sink, and a shell (or a ram) worth a share of that hull.
  const PIRATES = {
    raider: { over: -2, secs: 1.6, shell: 0.05, ram: 0.08, xp: 15 },
    corsair: { over: 1, secs: 6, shell: 0.08, xp: 50 },
    flagship: { over: 5, secs: 14, shell: 0.09, xp: 150 },
    fort: { over: 2, secs: 9, shell: 0.08, xp: 50 },
  };
  const ESCORT = 0.1;
  const pirateLevelAt = (kind, biome, far) => clamp(Math.round(dangerAt(biome, far)) + PIRATES[kind].over, species[kind].level, MAX_LEVEL);
  const pirateHealth = (kind, level) => Math.max(species[kind].hp, Math.round(kitAt(level).dps * PIRATES[kind].secs));
  const pirateHarm = (kind, level, what = "shell") => Math.max(what === "ram" ? RAM_HARM : species[kind].harm, Math.round(kitAt(level).hull * PIRATES[kind][what]));
  // Pirate water: this share of the seas of ring 2 and beyond. Each holds one patrol (a cutter and two raiders on a
  // beat) and, half the time, one fort. Nothing else hostile is dealt anywhere.
  const PIRATE_SEAS = 0.24, FORT_RATE = 1, PATROL_BEAT = 380, BASE_TOUGH = 3, BASE_OVER = 2;
  // Crews (see `crewOf` in the atlas). CREW_FIRST is three sets of nine: the place in the set goes by the sea's place
  // in a three-by-three tile, so seas that touch never share a first word; CREW_MAIN goes the same way. None of the
  // main colours is the player's red.
  const CREW_FIRST = ["Saltwidow", "Brass Gull", "Black Kettle", "Drowned Bell", "Ashen Tide", "Marrow", "Gilt Eel", "Hollow Sun", "Thornback",
    "Pale Anchor", "Ninefinger", "Greywater", "Cinder Crab", "Lantern Jaw", "Wormwood", "Blue Tallow", "Iron Heron", "Fogborn",
    "Splitkeel", "Tarred Hand", "Bonefish", "Quiet Key", "Verdigris", "Longshadow", "Salt Thorn", "Hungry Gull", "Stormglass"];
  const CREW_LAST = ["Reavers", "Company", "Brotherhood", "Wreckers", "Fleet", "Hands", "Sons", "Wake", "Tithe", "Dogs", "Free Sail", "Cutters", "Kin", "Raiders"];
  const CREW_PLAIN = new Set(["Company", "Free Sail", "Kin"]);
  const CREW_RANK = ["Captain", "Captain", "Captain", "Mother", "Old", "Commodore", "Red-Handed", "Black"];
  const CREW_NAMES = ["Morrow", "Sarn", "Vex", "Odalie", "Brann", "Quill", "Hesper", "Tolliver", "Ysolde", "Crake", "Marrin", "Dace", "Ottoline", "Skerry", "Vane", "Halloran", "Peake", "Zubiri", "Linnet", "Garrow"];
  const CREW_SHIPS = ["Gallows Tide", "Widow's Purse", "Long Patience", "Black Tithe", "Second Drowning", "Unpaid Debt", "Gull's Laugh", "Quiet Knife", "Last Lantern", "Salt Verdict", "Cold Supper", "Ninth Wave"];
  const CREW_HOLDS = ["Roost", "Hold", "Stack", "Keep", "Nest", "Rock", "Teeth", "Anchorage", "Watch", "Den"];
  const CREW_MAIN = ["#1f2a44", "#e0a526", "#1d6b5a", "#6a2c8c", "#d9d2c2", "#23262b", "#2f8fc4", "#c4621a", "#5d7a1f"];
  const CREW_TRIM = ["#f0e6d0", "#c9a23a", "#17181c", "#7fd0c0", "#e0a526", "#d9d2c2"];
  const CREW_SAIL = ["#cdbf9c", "#3a3a40", "#55607a", "#b98a3c", "#8a9a8a"];
  const CREW_EMBLEMS = ["skull", "gull", "anchor", "eel", "sun", "hand", "crab", "key", "eye", "thorn"];
  const CREW_PATTERNS = ["plain", "stripes", "halves", "quarter", "border", "chevron"];

  // ---- chiefs: the field's own small bosses ------------------------------------------------------------------------
  // A chief is a named alpha of an ordinary species: at most one to a sea, well away from its port and its lair. It
  // is CHIEF_SIZE times the size, CHIEF_OVER levels over its water, has CHIEF_SECS seconds of fire in it, and fights
  // with two or three of the bosses' moves, chosen by the body it has. Beaten down, it floats for CHIEF_DOWN seconds
  // and one hook or harpoon lands it.
  const CHIEF_SIZE = 1.7, CHIEF_OVER = 3, CHIEF_SECS = 30, CHIEF_WAKE = 250, CHIEF_LEASH = 760, CHIEF_HOME = 900, CHIEF_DOWN = 90;
  const CHIEF_RATE = [0, 0.38, 0.48, 0.54, 0.62];
  const chiefCombos = (a, b, c) => [[[a], [b]], [[a, b], [b, a]], c ? [[a, b], [c], [b, c]] : [[a, a], [b, a], [a, b]]];
  const CHIEF_STYLES = {
    // Fish, sharks, crocodiles: a rush through the boat and a blow of the tail.
    biter: { pace: 60, keep: 170, far: "charge", moves: { charge: { width: 70, reach: 440, over: 130, warn: 1.25, harm: 0.3 }, sweep: { spread: 1.7, radius: 210, warn: 1.2, harm: 0.24 } } },
    // Frogs and newts: a leap onto the boat and a tongue.
    leaper: { pace: 24, keep: 190, far: "slam", moves: { slam: { leap: true, hop: 340, radius: 80, warn: 1.4, harm: 0.3 }, sweep: { spread: 0.7, radius: 320, warn: 1.2, harm: 0.24 } } },
    // Rays: a long glide and what they shake from their wings.
    glider: { pace: 80, keep: 220, far: "charge", moves: { charge: { width: 84, reach: 520, over: 150, warn: 1.25, harm: 0.3 }, rain: { count: 4, radius: 42, warn: 1.2 } } },
    // Jellies: stings let fall, and a pulse.
    drifter: { pace: 22, keep: 180, far: "rain", moves: { rain: { count: 5, radius: 44, warn: 1.25 }, ring: { radius: 280, width: 40, warn: 1.3, live: 1.4 } } },
    // Turtles, clams, urchins, stars: the shell brought down, the wave it sends out, and (cornered) a turning sea.
    shell: { pace: 26, keep: 170, far: "slam", moves: { slam: { radius: 78, warn: 1.4 }, ring: { radius: 290, width: 42, warn: 1.35, live: 1.5 }, whirl: { radius: 260, core: 74, pull: 110, live: 2.8 } } },
    // Crabs and shrimps: a claw swung and a sideways run.
    claw: { pace: 44, keep: 160, far: "charge", moves: { sweep: { spread: 1.9, radius: 200, warn: 1.25 }, charge: { width: 86, reach: 380, over: 120, warn: 1.3, harm: 0.3, side: true } } },
    // Eels and ribbons: a lunge, and a coil thrown round the boat.
    coil: { pace: 70, keep: 200, far: "charge", moves: { charge: { width: 66, reach: 460, over: 140, warn: 1.2, harm: 0.3 }, ring: { closing: true, radius: 200, width: 44, warn: 1.35, live: 1.5 } } },
    // Whales: a breach and the swell from it.
    breacher: { pace: 40, keep: 210, far: "slam", moves: { slam: { radius: 96, warn: 1.5 }, ring: { radius: 320, width: 44, warn: 1.35, live: 1.6 } } },
    // Squid and nautilus: ink spat ahead of the boat and a spin that draws it in.
    inker: { pace: 36, keep: 210, far: "spit", moves: { spit: { count: 3, radius: 54 }, whirl: { radius: 260, core: 72, pull: 115, live: 2.8 } } },
  };
  for (const style of Object.values(CHIEF_STYLES)) { style.kinds = Object.keys(style.moves); style.combos = chiefCombos(...style.kinds); }
  const CHIEF_STYLE_OF = { fish: "biter", shark: "biter", croc: "biter", newt: "leaper", frog: "leaper", ray: "glider", jelly: "drifter", shell: "shell", turtle: "shell", clam: "shell",
    urchin: "shell", star: "shell", slug: "shell", crab: "claw", shrimp: "claw", coil: "coil", eel: "coil", leviathan: "breacher", whale: "breacher", squid: "inker", nautilus: "inker" };
  const chiefStyleOf = (data) => CHIEF_STYLE_OF[data.plan] || CHIEF_STYLE_OF[data.motion] || "biter";
  const chiefHealth = (level) => Math.max(40, Math.round(kitAt(level).dps * CHIEF_SECS / 5) * 5);
  const CHIEF_TITLES = ["Old", "Mother", "Blind", "Ragged", "Grey", "Iron", "Hook-Scarred", "Three-Scar", "Widow", "Patient", "One-Eyed", "Salt", "Crooked", "Hungry", "Quiet", "Lame"];
  // Which animal is chief in a water: a plain resident of it, big enough to be worth the name. `r` is 0 to 1.
  function chiefPick(biome, r, r2) {
    const pool = (residents[biome] || []).filter((id) => !species[id].rare && !species[id].legend && species[id].size >= 50).sort();
    const id = pool.length ? pool[Math.min(pool.length - 1, Math.floor(r * pool.length))] : "mossback";
    return { species: id, style: chiefStyleOf(species[id]), name: CHIEF_TITLES[Math.min(CHIEF_TITLES.length - 1, Math.floor(r2 * CHIEF_TITLES.length))] + " " + species[id].name };
  }

  // ---- the gauntlet -------------------------------------------------------------------------------------------------
  // A few lairs of ring 2 and beyond are not simply sailed up to. Three chiefs hold the way in, TRIAL_STEP apart on a
  // line that ends at the lair; each wakes only when the one before is down, and the boss cannot be woken or hurt
  // until all three are. Its chests are better for it: the top drop is TRIAL_TOP times as likely.
  const BOSS_NEAR = 340, TRIAL_STAGES = 2, TRIAL_RATE = 0, TRIAL_STEP = 700, TRIAL_RADIUS = 330, TRIAL_WIDTH = 480, TRIAL_TOP = 2;
  const TRIAL_LAST = ["Road", "Approach", "Thresholds", "Ladder", "Narrows", "Stations"];

  // ---- wanderers ----------------------------------------------------------------------------------------------------
  // Half the seas past home have one friendly craft somewhere in them. Each kind has one thing to offer (`state.hail`).
  const NPC_RATE = 0.5, NPC_REACH = 190;
  const NPCS = {
    angler: { species: "rivalangler", names: ["Nan Tolliver", "Old Pike Marrow", "Bristle Jo", "Quiet Odessa"], text: "First to three catches in ninety seconds. My purse against yours." },
    mapmaker: { species: "mapmaker", names: ["Inkfingered Sable", "Mister Quill", "Thessaly of the Charts"], text: "I have drawn what lies out there. For a price I will mark it on your chart." },
    ferryman: { species: "ferryman", names: ["Brother Low-Tide", "Sister Ebb", "Old Candle"], text: "The shrine asks for one fish. Bring it, and the water will know you for a while." },
    tinker: { species: "tinker", names: ["Copper Annie", "Rivet", "Uncle Sprocket"], text: "" },
    castaway: { species: "castaway", names: ["Wet Tom", "Marguerite of Nowhere", "The last of the Petrel's crew", "A cook with no ship"], text: "Any port will do. I can pay, once I am standing on something that does not move." },
  };
  const NPC_KINDS = Object.keys(NPCS);
  const WAGER_NEED = 3, WAGER_SECONDS = 90, BLESSING_SECONDS = 240;
  const BLESSINGS = {
    calm: { name: "Calm Water", text: "Blows fall 15% lighter on the hull.", stats: { armor: 0.15 } },
    creel: { name: "Full Creel", text: "+10% to every hook.", stats: { luck: 0.1 } },
    wind: { name: "Fair Wind", text: "+12% boat speed.", stats: { speed: 0.12 } },
    eye: { name: "Clear Eye", text: "+25% experience.", stats: { xp: 0.25 } },
  };
  const BLESSING_KEYS = Object.keys(BLESSINGS);

  // ---- named variants ---------------------------------------------------------------------------------------------
  // Now and then an ordinary animal, or a pirate, carries one mark (`entity.mark`): the same health, a harder bite
  // (MARK_HARM), one trick of its own, and its own drop. About one is met every ten minutes.
  const MARK_HARM = 1.35, MARK_EVERY = [480, 720], MARK_XP = 2;
  const MARKS = {
    barnacled: { name: "Barnacled", text: "Armoured at the bow. Only a hit from abeam or astern tells.", drop: ["plate", 3] },
    stormfed: { name: "Stormfed", text: "Lightning walks with it. Watch the water for where it will fall.", drop: ["pearl", 2] },
    brooding: { name: "Brooding", text: "Strike it and its young spill out.", drop: ["fiber", 4] },
    lanternlit: { name: "Lanternlit", text: "It dives, and comes back glowing. Only while it glows can it be taken.", drop: ["glimmer", 1], animal: true },
    tidebound: { name: "Tidebound", text: "The sea leans toward it and takes the boat along.", drop: ["salvage", 3] },
    gilded: { name: "Gilded", text: "It runs. Stop it inside thirty seconds and it pays for the whole voyage.", drop: ["crowns", 0] },
  };
  for (const [key, row] of Object.entries(MARKS)) row.key = key;
  const MARK_KEYS = Object.keys(MARKS);

  // ---- the atlas: seas -------------------------------------------------------------------------------------------
  // The endless sea is cut into seas: one grid point every `SEA` units, each pushed off its place by up to
  // `SEA_JITTER` of a cell, and every point of the sea belongs to the nearest (so the borders are crooked, not a
  // grid). The home sea's point is the mooring's own origin. A sea knows its ring (how far its point is from home),
  // the water it mostly is, how dangerous it is, and holds exactly one port and at most one lair with a boss in it.
  // Everything here follows from the seed alone and is worked out when first asked for.
  //   lairs   never within LAIR_EDGE of a sea border, LAIR_HOME of home or LAIR_APART of another lair
  //   ports   one to a sea, at least PORT_FROM_LAIR from its lair, in the sea's own water
  const SEA = 3200, SEA_JITTER = 0.28;
  const LAIR_EDGE = 900, LAIR_APART = 2600, LAIR_HOME = 3000, LAIR_CLEAR = 500, PORT_FROM_LAIR = 800;
  // In addition to four fixed discoveries, some seas roll a local lair.
  const RING_AT = [5000, 8300, 11600];
  const LAIR_RATE = [0, .07, .15, .2, .28];
  const SEA_FIRST = ["Hollow", "Saltmother", "Lantern", "Gull", "Quiet", "Amber", "Widow's", "Thousand-Oar", "Tallow", "Moss", "Bell", "Heron", "Sleeping", "Glass", "Ninefold", "Wicker",
    "Longshadow", "Honeyed", "Old Man's", "Cormorant", "Paper", "Low Sun", "Threadbare", "Whistling", "Black Kettle", "Drowned Kite", "Seven Lamps", "Foxfire", "Slow", "Unmended",
    "Grey Mare's", "Candlewick", "Half-Moon", "Tinker's", "Sorrel", "Blind Pilot's"];
  const SEA_LAST = {
    shelf: ["Reach", "Water", "Roads", "Sound"], kelp: ["Weald", "Tangle", "Greens", "Meadows"], shoal: ["Shoals", "Banks", "Flats", "Shallows"],
    current: ["Run", "Race", "Passage", "Stream"], trench: ["Deep", "Gulf", "Trench", "Dark"], reef: ["Gardens", "Reefs", "Lagoon", "Coral"],
    mangrove: ["Roots", "Backwater", "Creeks", "Thicket"], ice: ["Floes", "Ice", "Cold", "White"], volcano: ["Cinders", "Kiln", "Smoke", "Embers"],
    marsh: ["Mere", "Reeds", "Fen", "Marsh"], canyon: ["Stair", "Cleft", "Narrows", "Fault"],
  };
  const atlasCache = new Map();
  function atlasOf(seed) {
    const made = atlasCache.get(seed);
    if (made) return made;
    const { biomeAt, piracyAt } = watersOf(seed);
    const sites = new Map();
    const siteOf = (i, j) => {
      const key = i + "," + j;
      let site = sites.get(key);
      if (!site) {
        site = i === 0 && j === 0 ? { i, j, key, x: 0, y: 0 } : { i, j, key,
          x: (i + (hash(i * 7 + 3, j * 13 - 5, seed ^ 81001) - 0.5) * 2 * SEA_JITTER) * SEA,
          y: (j + (hash(i * 11 - 7, j * 5 + 9, seed ^ 81013) - 0.5) * 2 * SEA_JITTER) * SEA };
        sites.set(key, site);
      }
      return site;
    };
    // Which sea a point lies in: the nearest of the nine points round it.
    function locate(x, y) {
      const gi = Math.round(x / SEA), gj = Math.round(y / SEA);
      let best = null, least = Infinity;
      for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) {
        const site = siteOf(i, j), d = (x - site.x) * (x - site.x) + (y - site.y) * (y - site.y);
        if (d < least) { least = d; best = site; }
      }
      return best;
    }
    // How far a point is from the nearest border of the sea it lies in.
    function edgeAt(x, y, site = locate(x, y)) {
      const own = (x - site.x) * (x - site.x) + (y - site.y) * (y - site.y);
      let near = Infinity;
      for (let j = site.j - 2; j <= site.j + 2; j++) for (let i = site.i - 2; i <= site.i + 2; i++) {
        if (i === site.i && j === site.j) continue;
        const other = siteOf(i, j);
        near = Math.min(near, ((x - other.x) * (x - other.x) + (y - other.y) * (y - other.y) - own) / (2 * Math.hypot(other.x - site.x, other.y - site.y)));
      }
      return near;
    }
    // What a sea is before anything is put in it: its ring, its water, its danger, its pirates, and the spots a lair could go.
    const bases = new Map();
    function baseOf(i, j) {
      const site = siteOf(i, j);
      let base = bases.get(site.key);
      if (base) return base;
      const far = Math.hypot(site.x, site.y);
      const ring = i === 0 && j === 0 ? 0 : far < RING_AT[0] ? 1 : far < RING_AT[1] ? 2 : far < RING_AT[2] ? 3 : 4;
      base = { site, key: site.key, i, j, far, ring, rank: hash(i * 3 + 1, j * 5 - 2, seed ^ 81023), roll: hash(i * 5 - 4, j * 3 + 7, seed ^ 81031), spots: null, survey: null };
      bases.set(site.key, base);
      return base;
    }
    // A lattice of points over the sea: those that are its own say what water it mostly is, how dangerous, how piratical.
    function surveyOf(base) {
      if (base.survey) return base.survey;
      const tally = {}, site = base.site;
      let pirates = 0, lo = Infinity, hi = 0, n = 0;
      for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) {
        const x = site.x + u * 520, y = site.y + v * 520;
        if (locate(x, y) !== site) continue;
        const biome = biomeAt(x, y), level = Math.round(dangerAt(biome, Math.hypot(x, y)));
        tally[biome] = (tally[biome] || 0) + 1;
        pirates += piracyAt(x, y);
        lo = Math.min(lo, level); hi = Math.max(hi, level); n++;
      }
      const theme = Object.keys(tally).sort((a, b) => tally[b] - tally[a] || (a < b ? -1 : 1))[0];
      return (base.survey = { theme, level: [lo, hi], pirates: Math.round(pirates / n * 100) / 100 });
    }
    function spotsOf(base) {
      if (base.spots) return base.spots;
      const spots = [], { site, i, j } = base;
      for (let k = 0; k < 30; k++) {
        const a = hash(i * 17 + k, j * 19 - k, seed ^ 81041) * TAU, r = Math.sqrt(hash(i * 23 - k, j * 29 + k, seed ^ 81043)) * 1500;
        const x = site.x + Math.cos(a) * r, y = site.y + Math.sin(a) * r;
        if (Math.hypot(x, y) < LAIR_HOME || locate(x, y) !== site || edgeAt(x, y, site) < LAIR_EDGE) continue;
        spots.push({ x, y, biome: biomeAt(x, y) });
      }
      return (base.spots = spots);
    }
    const fits = (boss, biome) => !BOSSES[boss].water || BOSSES[boss].water.includes(biome);
    const outranks = (a, b) => a.rank > b.rank || (a.rank === b.rank && a.key > b.key);
    // The lair of a sea, or null. A sea gives way to every sea that outranks it: it takes the first of its spots that
    // is far enough from the lairs those have already taken, so the answer never depends on the order of asking.
    const forced = new Map(), lairs = new Map();
    function lairOf(i, j) {
      const base = baseOf(i, j), key = base.key;
      if (lairs.has(key)) return lairs.get(key);
      lairs.set(key, null);
      const must = forced.get(key);
      let lair = null;
      if (base.ring > 0 && (must || base.roll < LAIR_RATE[base.ring])) {
        const taken = [];
        for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
          if (!di && !dj) continue;
          const other = baseOf(i + di, j + dj);
          if (!outranks(other, base)) continue;
          const theirs = lairOf(i + di, j + dj);
          if (theirs) taken.push(theirs);
        }
        // Which boss: each sea has its own order of preference, and would rather not repeat a neighbour.
        // Keep a mix of tiers offshore and a small chance of an early discovery beyond the near seas.
        const out = Math.hypot(base.site.x, base.site.y);
        const outlier = !must && out < BOSS_REACH[3][0] && hash(i, j, seed ^ 81291) < .018;
        const top = outlier || out >= BOSS_REACH[3][0] && hash(i * 53 + 9, j * 59 - 7, seed ^ 81077) < TOP_BOSS_RATE;
        const order = must ? [must] : bossIds.filter((id) => !BOSSES[id].village && BOSSES[id].ring <= base.ring && (top || (BOSS_TIER[id] ?? 1) < 3))
          .map((id, k) => { const lower = hash(i * 61 - 3, j * 67 + 5, seed ^ 81091), want = top ? 3 : Math.max(0, Math.min(2, bossTierAt(out)) - (lower < 0.3 ? 2 : lower < 0.65 ? 1 : 0)), off = Math.abs((BOSS_TIER[id] ?? 1) - want) * (want === 3 && (BOSS_TIER[id] ?? 1) === 2 ? 0.2 : 1);
            // (A sea would rather hold a boss of its own tier: two tiers off is a last resort.)
            return [id, hash(i * 31 + k, j * 37 - k, seed ^ 81053) + (taken.some((other) => other.boss === id) ? 1 : 0) + off * 2]; }).sort((a, b) => a[1] - b[1]).map((pair) => pair[0]);
        pick: for (const boss of order) for (const spot of spotsOf(base)) {
          const far = Math.hypot(spot.x, spot.y), tier = BOSS_TIER[boss] ?? 1;
          if (far < BOSS_REACH[tier][0] && !(outlier && far >= 4600)) continue;
          if (!fits(boss, spot.biome) || taken.some((other) => Math.hypot(other.x - spot.x, other.y - spot.y) < LAIR_APART)) continue;
          lair = { id: "sea:" + key + "/lair", bossId: "sea:" + key + "/boss", sea: key, boss, kind: BOSSES[boss].lair, x: spot.x, y: spot.y, biome: spot.biome,
            angle: hash(i * 41 + 5, j * 43 - 9, seed ^ 81061) * TAU, level: Math.max(bossBand(boss)[0], bossLevelFor(boss, spot.biome, Math.hypot(spot.x, spot.y)) - Math.floor(hash(i * 71 + 1, j * 73 - 1, seed ^ 81101) * 8)), tier: (BOSS_TIER[boss] ?? 1) + 1 };
          break pick;
        }
      }
      lairs.set(key, lair);
      return lair;
    }
    // Guarantee two approachable lairs, a distant city and a far gate, in priority order.
    {
      const near = [];
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (i || j) near.push(baseOf(i, j));
      near.sort((a, b) => a.far - b.far || (a.key < b.key ? -1 : 1));
      [["hundredth", 1], ["knotmother", 1], ["keptone", 4], ["custodian", 3]].forEach(([boss, ring], k) => {
        for (const base of near) {
          if (base.ring < ring || base.far + 1500 < BOSS_REACH[BOSS_TIER[boss]][0] || forced.has(base.key)) continue;
          const rank = base.rank;
          forced.set(base.key, boss);
          base.rank = 2 - k * 0.1;
          lairs.delete(base.key);
          if (lairOf(base.i, base.j)) return;
          forced.delete(base.key);
          base.rank = rank;
          lairs.delete(base.key);
        }
      });
    }
    // The one port of a sea: a trader's island where the water is shallow enough to stand one in, otherwise the
    // water The Kettle & Shell works. Home's is the mooring.
    const ports = new Map();
    function portOf(i, j) {
      const base = baseOf(i, j), key = base.key;
      if (ports.has(key)) return ports.get(key);
      let port = null;
      if (base.ring === 0) port = { id: "home", sea: key, x: PORT.x, y: PORT.y, kind: "home" };
      else {
        const lair = lairOf(i, j), site = base.site;
        const good = (x, y, margin) => Math.hypot(x, y) > 1500 && locate(x, y) === site && edgeAt(x, y, site) >= margin && !(lair && Math.hypot(lair.x - x, lair.y - y) < PORT_FROM_LAIR);
        const make = (x, y, k) => {
          // One port in five is the walking shell-town; the rest are landings.
          const island = hash(i * 47 + k, j * 53 - k, seed ^ 81071) < 0.88;
          return { id: "sea:" + key + "/port", sea: key, x, y, kind: island ? "island" : "teahouse", angle: hash(i * 59 - 3, j * 61 + 4, seed ^ 81073) * TAU };
        };
        for (let k = 0; k < 24 && !port; k++) {
          const a = hash(i * 67 + k, j * 71 - k, seed ^ 81077) * TAU, r = Math.sqrt(hash(i * 73 - k, j * 79 + k, seed ^ 81083)) * 1300;
          const x = site.x + Math.cos(a) * r, y = site.y + Math.sin(a) * r;
          if (good(x, y, 650)) port = make(x, y, k);
        }
        // No room found that far from the borders: try again nearer to them.
        for (let k = 24; k < 56 && !port; k++) {
          const a = hash(i * 67 + k, j * 71 - k, seed ^ 81077) * TAU, r = Math.sqrt(hash(i * 73 - k, j * 79 + k, seed ^ 81083)) * 1400;
          const x = site.x + Math.cos(a) * r, y = site.y + Math.sin(a) * r;
          if (good(x, y, 300)) port = make(x, y, k);
        }
        // Still none. A lair is LAIR_EDGE from every border, so a point 850 from it, on the side of the sea's own
        // point, is certainly in this sea and clear of the lair. With no lair the sea's own point will do.
        if (!port && lair) {
          const d = Math.hypot(site.x - lair.x, site.y - lair.y), a = d > 1 ? Math.atan2(site.y - lair.y, site.x - lair.x) : hash(i, j, seed ^ 81079) * TAU;
          port = make(lair.x + Math.cos(a) * 850, lair.y + Math.sin(a) * 850, 60);
        }
        if (!port) port = make(site.x, site.y, 60);
      }
      ports.set(key, port);
      return port;
    }
    // ---- what else a sea holds: a gauntlet, pirates, a chief, a wanderer ----------------------------------------
    // Each is worked out once, from the seed, and keeps clear of what was placed before it: lair and port first, then
    // the way in to a lair, then pirates, then the chief, then the wanderer.
    const memo = (map, key, make) => { if (!map.has(key)) { map.set(key, null); map.set(key, make()); } return map.get(key); };
    const apart = (x, y, things, least) => things.every((thing) => !thing || Math.hypot(thing.x - x, thing.y - y) >= least);
    const trials = new Map(), forts = new Map(), patrols = new Map(), chiefs = new Map(), npcs = new Map();
    function trialOf(i, j) {
      const base = baseOf(i, j), key = base.key;
      return memo(trials, key, () => {
        const lair = lairOf(i, j);
        if (!lair || base.ring < 1 || hash(i * 109 + 2, j * 113 - 6, seed ^ 81101) >= TRIAL_RATE) return null;
        // The way in keeps clear of every port and every other lair for two seas round, and comes from the home side if it can.
        const others = [];
        for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
          others.push([portOf(i + di, j + dj), 700]);
          const other = di || dj ? lairOf(i + di, j + dj) : null;
          if (other) others.push([other, 1100]);
        }
        const home = Math.atan2(-lair.y, -lair.x);
        for (const bend of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, Math.PI]) {
          const a = home + bend, points = [2, 1].map((n) => ({ x: lair.x + Math.cos(a) * TRIAL_STEP * n, y: lair.y + Math.sin(a) * TRIAL_STEP * n }));
          if (points.some((p) => Math.hypot(p.x, p.y) < 1700 || others.some(([other, least]) => Math.hypot(other.x - p.x, other.y - p.y) < least))) continue;
          const id = "sea:" + key + "/trial";
          const stages = points.map((p, n) => ({ id: id + "/" + n, x: p.x, y: p.y, angle: a + Math.PI, radius: TRIAL_RADIUS, level: clamp(lair.level - 5 + n * 2, 3, MAX_LEVEL),
            ...chiefPick(biomeAt(p.x, p.y), hash(i * 137 + n, j * 139 - n, seed ^ 81107), hash(i * 149 - n, j * 151 + n, seed ^ 81109)) }));
          const name = "The " + SEA_FIRST[Math.floor(hash(i * 157 + 4, j * 163 - 4, seed ^ 81119) * SEA_FIRST.length)] + " " + TRIAL_LAST[Math.floor(hash(i * 167 - 5, j * 173 + 5, seed ^ 81131) * TRIAL_LAST.length)];
          return { id, sea: key, x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2, angle: a + Math.PI, name, stages, boss: lair.boss, bossId: lair.bossId, lair: { x: lair.x, y: lair.y } };
        }
        return null;
      });
    }
    const stagesNear = (i, j) => {
      const out = [];
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const trial = trialOf(i + di, j + dj); if (trial) out.push(...trial.stages); }
      return out;
    };
    // A spot of a sea's own, `margin` from its borders, that `ok(x, y, biome)` agrees to; the first of 24 tried.
    function spotIn(base, salt, reach, margin, ok) {
      const { site, i, j } = base;
      for (let k = 0; k < 24; k++) {
        const a = hash(i * 17 + k, j * 19 - k, seed ^ salt) * TAU, r = Math.sqrt(hash(i * 23 - k, j * 29 + k, seed ^ (salt + 6))) * reach;
        const x = site.x + Math.cos(a) * r, y = site.y + Math.sin(a) * r;
        if (locate(x, y) !== site || edgeAt(x, y, site) < margin) continue;
        if (ok(x, y, biomeAt(x, y))) return { x, y };
      }
      return null;
    }
    const pirateSea = (base) => base.ring >= 2 && hash(base.i * 127 + 5, base.j * 131 - 8, seed ^ 81103) < PIRATE_SEAS;
    // The crew of a pirate sea: one to a sea, grown from the sea's place in the grid so it is always the same. The
    // first word of its name and its main colour go by the cell's place in a three-by-three tile, so no two seas that
    // touch share either. Its base is a fort on a rock of its own (in the shallows if the sea has any that will do).
    const crews = new Map();
    function crewOf(i, j) {
      const base = baseOf(i, j);
      return memo(crews, base.key, () => {
        if (!pirateSea(base)) return null;
        const roll = (n) => hash(i * (307 + n * 6) + n, j * (311 + n * 10) - n, seed ^ (81307 + n * 24));
        const pick = (list, n) => list[Math.min(list.length - 1, Math.floor(roll(n) * list.length))];
        const tile = ((i % 3) + 3) % 3 + 3 * (((j % 3) + 3) % 3);
        const first = CREW_FIRST[tile + 9 * Math.min(CREW_FIRST.length / 9 - 1, Math.floor(roll(1) * CREW_FIRST.length / 9))], last = pick(CREW_LAST, 2);
        const name = (CREW_PLAIN.has(last) ? "" : "The ") + first + " " + last;
        const main = CREW_MAIN[tile], trims = CREW_TRIM.filter((hex) => hex !== main);
        const fixed = [lairOf(i, j), portOf(i, j)], stages = stagesNear(i, j);
        const fits = (x, y) => apart(x, y, fixed, 800) && apart(x, y, stages, 600);
        const spot = spotIn(base, 81139, 1300, 300, (x, y, biome) => SHALLOWS.includes(biome) && fits(x, y)) || spotIn(base, 81331, 1300, 300, fits) || { x: base.site.x, y: base.site.y };
        const captain = pick(CREW_RANK, 3) + " " + pick(CREW_NAMES, 4);
        return { id: "sea:" + base.key + "/crew", sea: base.key, name, short: first, captain, flagship: "The " + pick(CREW_SHIPS, 5),
          colors: [main, pick(trims, 6), pick(CREW_SAIL, 7)], emblem: pick(CREW_EMBLEMS, 8), pattern: pick(CREW_PATTERNS, 9),
          base: { x: spot.x, y: spot.y }, baseName: first + " " + pick(CREW_HOLDS, 10), raiders: roll(11) < 0.5 ? 2 : 1 };
      });
    }
    // The base: every pirate sea has the one.
    function fortOf(i, j) {
      const base = baseOf(i, j);
      return memo(forts, base.key, () => {
        const crew = crewOf(i, j);
        return crew && { id: "sea:" + base.key + "/fort", sea: base.key, x: crew.base.x, y: crew.base.y, size: 150, angle: hash(i * 191 + 8, j * 193 - 9, seed ^ 81149) * TAU, crew };
      });
    }
    function patrolOf(i, j) {
      const base = baseOf(i, j);
      return memo(patrols, base.key, () => {
        if (!pirateSea(base)) return null;
        const fixed = [lairOf(i, j), portOf(i, j)], fort = [fortOf(i, j)], stages = stagesNear(i, j);
        const fits = (x, y) => apart(x, y, fixed, 1000) && apart(x, y, fort, 500) && apart(x, y, stages, 700);
        const spot = spotIn(base, 81151, 1300, 500, (x, y, biome) => !SHALLOW_WATER.has(biome) && fits(x, y)) || spotIn(base, 81157, 1300, 400, fits);
        return spot && { id: "sea:" + base.key + "/patrol", sea: base.key, x: spot.x, y: spot.y, angle: hash(i * 197 + 1, j * 199 - 2, seed ^ 81163) * TAU, crew: crewOf(i, j) };
      });
    }
    function chiefOf(i, j) {
      const base = baseOf(i, j);
      return memo(chiefs, base.key, () => {
        // (A sea with a gauntlet has its three chiefs already.)
        if (base.ring < 1 || trialOf(i, j) || hash(i * 211 + 3, j * 223 - 4, seed ^ 81173) >= CHIEF_RATE[base.ring]) return null;
        const fixed = [lairOf(i, j), portOf(i, j), patrolOf(i, j)], fort = [fortOf(i, j)], stages = stagesNear(i, j);
        const spot = spotIn(base, 81181, 1300, 400, (x, y) => Math.hypot(x, y) > 1900 && apart(x, y, fixed, 900) && apart(x, y, fort, 600) && apart(x, y, stages, 700));
        if (!spot) return null;
        const biome = biomeAt(spot.x, spot.y);
        return { id: "sea:" + base.key + "/chief", sea: base.key, x: spot.x, y: spot.y, angle: hash(i * 227 + 5, j * 229 - 6, seed ^ 81199) * TAU,
          level: clamp(Math.round(dangerAt(biome, Math.hypot(spot.x, spot.y))) + CHIEF_OVER, 4, MAX_LEVEL),
          ...chiefPick(biome, hash(i * 233 + 7, j * 239 - 8, seed ^ 81203), hash(i * 241 - 9, j * 251 + 1, seed ^ 81223)) };
      });
    }
    function npcOf(i, j) {
      const base = baseOf(i, j);
      return memo(npcs, base.key, () => {
        if (base.ring < 1 || hash(i * 257 + 2, j * 263 - 3, seed ^ 81233) >= NPC_RATE) return null;
        const fixed = [lairOf(i, j), portOf(i, j), patrolOf(i, j), fortOf(i, j)], chief = [chiefOf(i, j)], stages = stagesNear(i, j);
        const spot = spotIn(base, 81239, 1300, 300, (x, y) => Math.hypot(x, y) > 1500 && apart(x, y, fixed, 800) && apart(x, y, chief, 600) && apart(x, y, stages, 600));
        if (!spot) return null;
        const npc = NPC_KINDS[Math.min(NPC_KINDS.length - 1, Math.floor(hash(i * 269 + 4, j * 271 - 5, seed ^ 81281) * NPC_KINDS.length))], row = NPCS[npc];
        return { id: "sea:" + base.key + "/npc", sea: base.key, npc, species: row.species, x: spot.x, y: spot.y, angle: hash(i * 277 + 6, j * 281 - 7, seed ^ 81283) * TAU,
          name: row.names[Math.min(row.names.length - 1, Math.floor(hash(i * 283 + 8, j * 293 - 9, seed ^ 81293) * row.names.length))] };
      });
    }
    const seas = new Map();
    function seaOf(i, j) {
      const base = baseOf(i, j);
      let sea = seas.get(base.key);
      if (sea) return sea;
      const lair = lairOf(i, j), port = portOf(i, j), survey = surveyOf(base);
      const first = SEA_FIRST[Math.floor(hash(i * 83 + 1, j * 89 - 1, seed ^ 81089) * SEA_FIRST.length)];
      const lasts = SEA_LAST[survey.theme] || SEA_LAST.shelf, last = lasts[Math.floor(hash(i * 97 - 2, j * 101 + 2, seed ^ 81091) * lasts.length)];
      const name = base.ring === 0 ? "Mosslight Water" : (hash(i * 103 + 3, j * 107 - 3, seed ^ 81097) < 0.6 ? "The " : "") + first + " " + last;
      const notes = [biomes[survey.theme].description];
      if (base.ring === 0) notes.push("Home water. Nothing here means the boat harm.");
      if (port.kind === "island") notes.push("A trader's landing stands here."); else if (port.kind === "teahouse") notes.push("The Kettle & Shell works this water.");
      if (lair && LAIR_HOLDS.has(lair.boss)) notes.push("Something sleeps here: " + species[lair.boss].name + ".");
      const pirate = pirateSea(base), trial = trialOf(i, j), chief = chiefOf(i, j), npc = npcOf(i, j), crew = crewOf(i, j);
      if (trial) notes.push("The way to it is held: " + trial.name + ".");
      if (chief) notes.push("A chief keeps this water: " + chief.name + ".");
      if (pirate) notes.push("Pirate water: " + crew.name + " sail from " + crew.baseName + ".");
      sea = { id: base.key, name, cx: base.site.x, cy: base.site.y, ring: base.ring, level: survey.level, theme: survey.theme,
        lair: lair && { kind: lair.kind, boss: lair.boss, x: lair.x, y: lair.y, level: lair.level, id: lair.bossId },
        port: { x: port.x, y: port.y, kind: port.kind }, pirates: pirate ? 1 : 0, pirate, crew,
        chief: chief && { id: chief.id, x: chief.x, y: chief.y, species: chief.species, name: chief.name, level: chief.level },
        trial: trial && { id: trial.id, name: trial.name, x: trial.x, y: trial.y, stages: trial.stages.map((stage) => ({ id: stage.id, x: stage.x, y: stage.y, species: stage.species, name: stage.name, level: stage.level })) },
        npc: npc && { id: npc.id, npc: npc.npc, x: npc.x, y: npc.y, name: npc.name }, notes };
      seas.set(base.key, sea);
      return sea;
    }
    const seaAt = (x, y) => { const site = locate(x, y); return seaOf(site.i, site.j); };
    // Every lair and port within `radius` of a point, wherever the borders run (good for radius up to half a sea).
    function around(x, y, radius) {
      const gi = Math.round(x / SEA), gj = Math.round(y / SEA), out = { lairs: [], ports: [], forts: [], patrols: [], chiefs: [], npcs: [], trials: [], spots: [] };
      const put = (list, thing, clear, reach = radius) => {
        if (!thing || Math.hypot(thing.x - x, thing.y - y) > reach) return;
        list.push(thing);
        if (clear) out.spots.push({ x: thing.x, y: thing.y, clear });
      };
      for (let j = gj - 2; j <= gj + 2; j++) for (let i = gi - 2; i <= gi + 2; i++) {
        put(out.lairs, lairOf(i, j));
        put(out.ports, portOf(i, j));
        put(out.forts, fortOf(i, j), 230);
        put(out.patrols, patrolOf(i, j), 260);
        put(out.chiefs, chiefOf(i, j), 200);
        put(out.npcs, npcOf(i, j), 160);
        // (A gauntlet is as long as two stages either side of its middle: it counts if any of it could be in reach.)
        const trial = trialOf(i, j);
        put(out.trials, trial, 0, radius + TRIAL_STEP);
        if (trial) for (const stage of trial.stages) if (Math.hypot(stage.x - x, stage.y - y) <= radius) out.spots.push({ x: stage.x, y: stage.y, clear: 240 });
      }
      return out;
    }
    // The seas a circle touches: the one at its middle and whichever others its rim and its half-way ring fall in.
    function touching(x, y, radius) {
      const found = new Map();
      const add = (px, py) => { const site = locate(px, py); if (!found.has(site.key)) found.set(site.key, seaOf(site.i, site.j)); };
      add(x, y);
      for (let k = 0; k < 16; k++) {
        const a = k * TAU / 16;
        add(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
        add(x + Math.cos(a + 0.2) * radius * 0.55, y + Math.sin(a + 0.2) * radius * 0.55);
      }
      return [...found.values()];
    }
    const atlas = { locate, edgeAt, seaOf, seaAt, lairOf, portOf, trialOf, fortOf, patrolOf, chiefOf, npcOf, crewOf, around, touching, siteOf, forced };
    if (atlasCache.size >= 6) atlasCache.delete(atlasCache.keys().next().value);
    atlasCache.set(seed, atlas);
    return atlas;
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
    const ranks = counts(gear, { rod: 1, cannon: 1 }, save?.gear);
    // Saves from before the gun had eight levels: the old fourth gun was the one that fires by itself.
    if (save && !save.rev && ranks.cannon >= 4) ranks.cannon = 5;
    for (const id of Object.keys(gear)) ranks[id] = clamp(ranks[id], id === "rod" || id === "cannon" ? 1 : 0, gear[id].levels.length);
    const owned = { skiff: true };
    for (const id of Array.isArray(save?.boats) ? save.boats : []) if (boats.byId[id]) owned[id] = true;
    const boatId = owned[save?.boatId] ? save.boatId : "skiff";
    let maxHull = 100 + keelHull[ranks.keel] + ranks.draft * 12 + boats.byId[boatId].hull;
    const flags = (catalog, list) => Object.fromEntries((Array.isArray(list) ? list : []).filter((id) => catalog[id]).map((id) => [id, true]));
    const startXp = carryXp(save);
    // The first lamp moved ahead of the harpoon lessons. Skip already paid lessons after lighting it.
    const savedStep = clamp(Math.floor(save?.story?.step) || 0, 0, STORY.length);
    const movedLamp = !save?.taskVersion && savedStep > 5 && savedStep <= 8;
    // A landed school leaves its patch empty even if the chunk is evicted or the game is reloaded.
    const restock = new Map(Object.entries(save?.restock || {}).filter(([, at]) => Number.isFinite(at) && at > (save.time || 0)));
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
    // Tamed bosses (see `petOf`): each is grown again from its seed, so only { id, boss, seed } has to be right.
    // Pals are frogs and nothing else now. What an older save had of other kinds is set aside untouched, not thrown away.
    const before = save?.shelved || {};
    const shelved = {
      friends: [...new Set([...(before.friends || []), ...friends])],
      pets: [...(before.pets || []), ...(Array.isArray(save?.pets) ? save.pets : []).filter((one) => one && typeof one === "object" && !one.frog)].filter((one, i, list) => list.findIndex((other) => other.id === one.id) === i),
      companion: before.companion || (typeof save?.companion === "string" && !save.companion.startsWith("pet:frog-") ? save.companion : null),
    };
    friends.length = 0;
    const pets = (Array.isArray(save?.pets) ? save.pets.filter((one) => one?.frog) : []).map((one) => (one && typeof one === "object" ? (one.frog ? frogPet(one.frog, one.id) : one.radiant ? radiantPet(one.species, Number(one.seed), one.level, one.id) : petOf(one.boss, Number(one.seed), one.id)) : null))
      .filter((one, i, list) => one && list.findIndex((other) => other && other.id === one.id) === i);
    for (const pet of pets) { const was = save.pets.find((one) => one?.id === pet.id); if (Number.isFinite(was?.reviveAt)) pet.reviveAt = Math.min(was.reviveAt, Date.now() + 300000); }
    const savedPet = typeof save?.companion === "string" && save.companion.startsWith("pet:") ? pets.find((one) => "pet:" + one.id === save.companion) || null : null;
    // Everyone sets out with a frog at their side.
    let companion = savedPet ? save.companion : null;
    if (!pets.length) pets.push(frogPet({ breed: "shades", seed: 20261228, size: 30 }));
    if (!companion && !(save?.shelved && save.companion === null)) companion = "pet:" + pets[0].id;
    // The forge: what has been made, what is worn (one per slot), and the trophies still in the hold.
    const forged = (Array.isArray(save?.forged) ? save.forged : []).filter((id, i, list) => forgeById[id] && list.indexOf(id) === i);
    // What bosses have left: relics (worn in the same four slots as forged pieces), things fitted to the gun, and
    // which lairs are empty now (by the boss's own id, so each sea's is its own).
    const relics = (Array.isArray(save?.relics) ? save.relics : []).filter((id, i, list) => relicById[id] && list.indexOf(id) === i);
    const gunMods = (Array.isArray(save?.gunMods) ? save.gunMods : []).filter((id, i, list) => gunModById[id] && list.indexOf(id) === i);
    const rodCase = [...new Set(["reed", ...(Array.isArray(save?.rodCase)?save.rodCase:[]).filter(id=>Object.hasOwn(rodStock,id))])];
    const installed = {}, hardware = [...gunMods,...(Array.isArray(save?.hardware)?save.hardware:[]).filter(id=>shopParts.some(p=>p.id===id))];
    for (const slot of partSlots) {
      const id = save?.installed ? save.installed[slot] : gunMods.find(id=>parts[id].slot===slot);
      if(hardware.includes(id) && parts[id].slot===slot && fitsGun(installed,parts[id])) installed[slot]=id;
    }
    const work=Object.fromEntries(slotWork.map(job=>[job.id,clamp(save?.work?.[job.id]|0,0,job.costs.length)]));
    const slain = Object.fromEntries(Object.entries(save?.slain && typeof save.slain === "object" ? save.slain : {}).filter(([id, kind]) => typeof id === "string" && species[kind]?.boss));
    for (const [id, kind] of Object.entries(slain)) { const old = /^ev\d+\/lamp(\d+)$/.exec(id); if (old) slain["lamp" + old[1] + "/keeper"] = kind; }
    const worn = Object.fromEntries(FORGE_SLOTS.map((slot) => {
      const id = save?.worn?.[slot];
      if(slot==="rod" && rodCase.includes(id))return [slot,id];
      return [slot, (forged.includes(id) && forgeById[id].slot === slot) || (relics.includes(id) && relicById[id].slot === slot) ? id : null];
    }));
    const trophies = Object.fromEntries(Object.entries(save?.trophies && typeof save.trophies === "object" ? save.trophies : {})
      .filter(([id, n]) => (species[id] || trophyNames[id]) && Number.isFinite(n) && n >= 1).map(([id, n]) => [id, Math.floor(n)]));
    // The Drowncoil and the Pale Choir are gone from the sea; a trophy of either counts as the one that took its place at the forge.
    for (const [old, now] of [["drowncoil", "hydra"], ["palechoir", "spiralking"]]) if (trophies[old]) { trophies[now] = (trophies[now] || 0) + trophies[old]; delete trophies[old]; }
    { const start = perksOf(pets.find((one) => "pet:" + one.id === companion) || null, worn); maxHull = Math.round((maxHull + start.hull) * (1 + start.hullPct)); }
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
      friends, shelved, companion, forged, worn, trophies, relics, gunMods, slain, installed, hardware, rodCase, work, plates:clamp(save?.plates|0,0,9), tow: null,
      // Tamed bosses, what the companion has been told to do (`ORDERS`; "stay" is not kept over a save, as where it
      // was is not), and the animal a hunting companion is on just now ({ id, species, x, y, on } or null, not saved).
      pets, order: ORDER_NAMES.includes(save?.order) && save.order !== "stay" ? save.order : "follow", hunt: null,
      // Where a boss is about to strike (see `BOSSES`), the three chests it leaves, and the sea the boat is in. None is saved.
      echoes: Math.max(0, Math.floor(save?.echoes) || 0),
      challenges: Math.max(0, Math.floor(save?.challenges) || 0),
      hazards: [], spoils: save?.spoils && spoils[save.spoils.boss] ? { ...save.spoils, tame: save.spoils.tame && { ...save.spoils.tame } } : null, sea: null,
      // The chief being fought ({ id, name, level, hp, maxHp, kind: "chief", ... }), the gauntlet the boat is inside
      // ({ id, stage, of, name }), the wanderer in hail ({ id, npc, name, text, cost, gives, can }), the places a
      // mapmaker has marked, a shrine's blessing, a wager under way and whoever is being carried to a port.
      foe: null, trial: null, hail: null, wager: null, blessing: null, passenger: null,
      // Fast paddling: { on (sprinting now), want (Shift is held), energy (0..max), max, spent (winded: no sprint until
      // the bar is back over SPRINT_BACK of full), rest (seconds until breath starts to come back) }. Never saved.
      // `dash` is what is left of the old tap dash: `t` is the seconds left of a sprint started by `world.dash()`.
      sprint: { on: false, want: false, energy: SPRINT_MAX, max: SPRINT_MAX, spent: false, rest: 0 }, dash: { t: 0, cool: 0, max: 0, angle: 0 },
      // What is carried ({ id: count }; a save from before there were items starts with two hull tar), what is at work
      // ([{ id, t, max }]: seconds left and length), the quick wheel (QUICK_SLOTS ids or null), and the wait between
      // uses ({ cool, max, horn }: `horn` is the Storm Horn's own wait).
      items: Object.fromEntries(ITEM_LIST.filter((row) => row.kind !== "bait").map((row) => [row.id, save?.items && typeof save.items === "object" ? clamp(Math.floor(Number(save.items[row.id] ?? (row.id === "kit" ? 1 : 0)) || 0), 0, row.max + (save.allies?.length ? ALLY_SKILLS.carry.stack : 0)) : row.id === "tar" ? 2 : row.id === "tonic" || row.id === "kit" ? 1 : 0])),
      buffs: (Array.isArray(save?.buffs) ? save.buffs : []).filter((one, i, list) => one && itemById[one.id]?.seconds && one.t > 0 && list.findIndex((other) => other && other.id === one.id) === i)
        .map((one) => ({ id: one.id, t: Math.min(Number(one.t), itemById[one.id].seconds), max: itemById[one.id].seconds })),
      quick: Array.from({ length: QUICK_SLOTS }, (_, k) => (Array.isArray(save?.quick) && itemById[save.quick[k]] && save.quick.indexOf(save.quick[k]) === k ? save.quick[k] : null)),
      use: { cool: 0, max: USE_COOL, horn: 0 },
      // The flags of crews whose bases have been broken ({ id, name, colors, emblem, pattern }).
      flags: (Array.isArray(save?.flags) ? save.flags : []).filter((flag) => flag && typeof flag.id === "string" && Array.isArray(flag.colors) && flag.colors.length === 3)
        .map((flag) => ({ id: flag.id, name: String(flag.name || ""), colors: flag.colors.map(String), emblem: String(flag.emblem || "skull"), pattern: String(flag.pattern || "plain") })),
      marks: (Array.isArray(save?.pins) ? save.pins : []).filter((pin) => pin && typeof pin.id === "string" && Number.isFinite(pin.x) && Number.isFinite(pin.y)).slice(0, 12)
        .map((pin) => ({ id: pin.id, kind: String(pin.kind || "lair"), x: pin.x, y: pin.y, name: String(pin.name || "") })),
      schools: [], creatures: [], islands: [], biome: "shelf", blocked: null, drift: { x: 0, y: 0 }, nearPort: false,
      tool: "rod", xp: startXp, level: levelFor(startXp), boatId, boats: owned,
      decos: flags(boats.decos, save?.decos), wearing: flags(boats.decos, save?.wearing),
      caught: save?.caught && typeof save.caught === "object" ? Object.fromEntries(Object.entries(save.caught).filter(([id, n]) => species[id] && Number.isFinite(n))) : {},
      radiant: null, offer: null,
      line: null, boss: null, wrecked: 0, sinking: false, shots: [], landmarks: [], reload: 1, sunk: Math.max(0, coordinate(save?.sunk)), tyrant: Math.max(0, coordinate(save?.tyrant)), tyrantChests: (Array.isArray(save?.tyrantChests) ? save.tyrantChests : []).filter((c) => c && typeof c.id === "string" && Number.isFinite(c.x) && Number.isFinite(c.y)).slice(0, 20), raiders: Math.max(0, coordinate(save?.raiders ?? save?.sunk)), catches: Math.max(0, coordinate(save?.catches)),
      passiveIn: Math.max(0, coordinate(save?.passiveIn)),
      // The net in the air (null when it is not), and how far its cooldown has run (1 = ready).
      net: null, netReady: 1, harpoonReady: 1,
      // Things on the sea floor near the boat, the one under the hull, the one being raised, and what has been kept.
      dread: 0, dockAt: null, flotsam: [], escort: [],
      salvage: null,
      gunMode: GUN_MODE_ORDER.includes(save?.gunMode) ? save.gunMode : "burst",
      harpoonId: harpoonById[save?.harpoonId] ? save.harpoonId : "h1",
      lamps: Math.max(0, Math.min(LAMPS, Math.floor(save?.lamps) || 0)), lamp: null,
      lampStage: Math.max(0, Math.min(2, Math.floor(save?.lampStage) || 0)),
      story: { step: movedLamp ? 5 : savedStep, afterLamp: movedLamp ? savedStep + 1 : save?.story?.afterLamp, haul: save?.story?.haul ? 1 : 0, chapter: Math.floor(save?.story?.chapter ?? -1), now: null },
      arms: (Array.isArray(save?.arms) ? save.arms : []).filter((id) => armById[id]),
      armId: armById[save?.armId] && save?.arms?.includes(save.armId) ? save.armId : "",
      eggs: (Array.isArray(save?.eggs) ? save.eggs : []).filter((e) => e && EGG_TIERS[e.tier] && Number.isFinite(e.readyAt)).slice(0, EGG_HOLD).map((e) => ({ ...e })), eggSites: [], frogs: [], frogShots: [], frogPal: null, frogsCaught: Math.max(0, Math.floor(save?.frogsCaught) || 0),
      look: Object.fromEntries(Object.keys(looks).map((part) => [part, looks[part].includes(save?.look?.[part]) ? save.look[part] : looks[part][0]])),
      receipts: Array.isArray(save?.receipts) ? save.receipts.slice(0, 4) : [],
      quests: Array.isArray(save?.quests) ? save.quests.filter((q) => q && Object.hasOwn(tasks, q.kind) && (save.taskVersion === 1 || q.have > 0) && q.need > 0 && (!q.species || species[q.species])).slice(0, 3)
        .map((q) => ({ ...q, reward: { ...q.reward, ...(q.reward?.material ? { material: keptMaterial(q.reward.material) } : {}) } })) : [],
      // The tug of war once something strong is hooked (see `startReel`). Never saved.
      reel: null,
      // The harpoon haul (see `startHaul`). Never saved.
      haul: null,
      // What the sea is doing just now (see `maintainEvents`), the sky over the boat, and how rough it is (0..1).
      event: null, storm: 0, weather: { kind: "clear", amount: 0, storm: 0, wind: [0.2, 0] },
      // Hull repairs owed to the boat by The Kettle & Shell.
      favour: Math.max(0, coordinate(save?.favour)) | 0,
      digs: [], digSite: null, digging: null, curios: flags(curios, save?.curios), raised: Math.max(0, coordinate(save?.raised)),
    };

    const chunks = new Map();
    // Things an event has put in the water: they are not part of any chunk and go when the event has gone.
    const guests = { schools: [], creatures: [], digs: [] };
    // (The graveyards' own tables: declared here because the first look round happens before the rules below are reached.)
    const graveClear = (x, y) => { const near = atlas.around(x, y, GRAVE_R + 500); return !near.lairs.length && !near.ports.length && !near.forts.length; };
    const graveMake = (id, x, y, n) => ({ id, kind: "graveyard", x, y, angle: hash(n, 5, seed ^ 0x51ab) * TAU, scale: 1, radius: GRAVE_R, name: "The Graveyard of Ships", wormId: id + "/worm",
      level: clamp(bossLevelAt(biomeAt(x, y), Math.hypot(x, y)) + WORM_OVER, 24, MAX_LEVEL),
      wrecks: Array.from({ length: 16 }, (_, k) => {
        const a = hash(k, n + 1, seed ^ 0x77a1) * TAU, r = GRAVE_R * (0.15 + 0.8 * Math.sqrt(hash(k, n + 2, seed ^ 0x13c7)));
        return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, angle: hash(k, n + 3, seed ^ 0x2be9) * TAU, size: 90 + hash(k, n + 4, seed ^ 0x4d05) * 120 };
      }) });
    let graveOne = null;
    const graveCells = new Map();
    // Sites a message in a bottle has pointed out.
    const charted = new Set(Array.isArray(save?.charted) ? save.charted : []);
    const entities = new Map();
    const rareClock = new Map(Array.isArray(save?.rareClock) ? save.rareClock.filter((entry) => Array.isArray(entry)) : []);
    let currentChunk = "";
    const openWater = { x: 0, y: 0 };
    let fireAt = -10;
    let netAt = -10, harpoonAt = -10;
    let shotId = 0;
    let stillHint = -100;
    let digHint = -100;
    let towFresh = true;

    // The waters and the atlas follow from the seed alone (see `watersOf`, `atlasOf`).
    const { rotation, outlets, biomeAt, livelyAt } = watersOf(seed);
    const atlas = atlasOf(seed);
    // Pirate water is a whole sea or none of it (`PIRATE_SEAS`): 1 inside one, 0 everywhere else.
    // (Pirate water whose crew has lost its base is pirate water no longer.)
    const piracyAt = (x, y) => { const sea = atlas.seaAt(x, y); return sea.pirate && !marks.has("broken:" + sea.crew.id) ? 1 : 0; };
    if (BLESSINGS[save?.blessing?.key] && save.blessing.left > 0) {
      const left = Math.min(BLESSING_SECONDS, Number(save.blessing.left));
      state.blessing = { key: save.blessing.key, name: BLESSINGS[save.blessing.key].name, text: BLESSINGS[save.blessing.key].text, until: state.time + left, left };
    }
    if (save?.passenger && typeof save.passenger.id === "string" && Number.isFinite(save.passenger.crowns)) {
      state.passenger = { id: save.passenger.id, name: String(save.passenger.name || "A castaway"), x: coordinate(save.passenger.x), y: coordinate(save.passenger.y), crowns: Math.max(0, save.passenger.crowns) | 0 };
    }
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
    // Nothing with a boss bar is fixed here any more: every lair, the first Watchers, kraken, Pale Gate and Drowned
    // City included, is placed by the atlas and dealt with its chunk outside the home waters.
    const fixedCreatures = [
      entity("first-cairnback", "cairnback", deepHome.x, deepHome.y, 0.65, seed),
      { ...entity("shelf-ribbonscale", "ribbonscale", 200, 194, -0.72, seed), starts: Math.max(17.5, restock.get("shelf-ribbonscale") || 0) },
    ];
    // One thing to find early: a ring of standing stones near home.
    const fixedLandmarks = [
      { id: "home-ring", kind: "ring", x: 372, y: -268, angle: 0.4, scale: 1 },
    ];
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
    if (save?.line && (save.line.water ? species[save.line.species] && Number.isFinite(save.line.x) && Number.isFinite(save.line.y)
        : entities.get(save.line.targetId)?.species === save.line.species) &&
        ["waiting", "bite"].includes(save.line.phase) && Number.isFinite(save.line.elapsed)) {
      state.line = { ...save.line };
    }
    state.biome = biomeAt(state.boat.x, state.boat.y);
    state.nearPort = atPort();
    state.seen.cairnback = true;

    const rig = () => boats.byId[state.boatId];
    const equipment = globalThis.HushEquipment.create({state, perksOf, petBy, blessings: BLESSINGS, items: itemById});
    const {perks} = equipment;
    // The tamed boss a companion string names ("pet:<id>"), or null; and what it is good for.
    function petBy(key) {
      return typeof key === "string" && key.startsWith("pet:") ? state.pets.find((one) => one.id === key.slice(4)) || null : null;
    }
    let craftKey = null, craftOf = null;
    function petCraft() {
      if (state.companion !== craftKey) { craftKey = state.companion; const pet = petBy(craftKey); craftOf = pet ? petSkill(pet) : null; }
      return craftOf;
    }
    const huntLuck = (target) => (state.hunt?.on && state.hunt.id === target.id ? ORDERS.hunt.luck : 0);
    // Tell the companion what to do. Staying, it holds the spot it is on.
    function setOrder(name, why) {
      if (!Object.hasOwn(ORDERS, name)) return false;
      if (state.order === name) return true;
      state.order = name;
      const mate = state.escort[0];
      if (mate) mate.hold = name === "stay" ? { x: mate.x, y: mate.y } : null;
      signal("order", ORDERS[name].name, { order: name, value: name, why, x: state.boat.x, y: state.boat.y });
      return true;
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
    // Keep the historical numeric save field as an alias for angler strength.
    function syncRod(announce) {
      const rank = gear.rod.levels.filter(i=>i.level<=state.level).length;
      const grew=rank>state.gear.rod;
      state.gear.rod = state.equippedRod = rank;
      if (grew && announce) signal("rod","Angler strength "+rank,{rank,name:"Angler strength "+rank});
    }
    function tackle(id=state.worn.rod||"reed") {
      const rod=rodBook[id], s={boatId:state.boatId,companion:state.companion,level:state.level,work:state.work,worn:{rod:id}};
      const base=279+2*(s.level-1), set=sets.find(x=>hasSet(s,x));
      const reach=base+rod.reach+s.work.guides*15+(set===sets[0]?30:0);
      const ease=rod.ease+(rod.stats?.reel||0)*.32+s.work.grip*.04;
      return {rod,reach,base,ease,set};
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
        for (const kit of Object.values(gear)) if(kit!==gear.rod)for (const item of kit.levels) if (within(item.level)) opened.push("the " + item.name);
        const net = within(NET_LEVEL), spear = within(HARPOON_LEVEL);
        state.level = level;
        signal("levelup", "Level " + level + (net ? " · You have a fishing net: it takes anything 3 levels under you at once, no fight" : "") +
          (opened.length ? " · " + opened.slice(0, 3).join(", ") + (opened.length > 3 ? " and more" : "") + " can now be built" : ""),
          { level, net, harpoon: spear, opened, next: nextRung(level), x: state.boat.x, y: state.boat.y });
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

    const ecology = (x, y) => {
      const here = ecologyOf(biomeAt(x, y), x, y), lively = livelyAt(x, y);
      return { ...here, lively, density: here.density * GROUPS_PER_SLOT * lively, pirates: piracyAt(x, y) };
    };

    // Where the boat could dock right now: the home mooring, a trader's landing, or a trading junk alongside.
    function dockSpot() {
      if (distance(state.boat, state.port) <= state.port.radius) return { kind: "home", name: state.port.name };
      if (state.islands.some((island) => island.feature === "trader" && distance(state.boat, island) < island.size * 0.36 + 150)) return { kind: "island", name: "Trader's Landing" };
      if (state.creatures.some((item) => item.visible && species[item.species].vessel && !species[item.species].npc && distance(state.boat, item) < 270)) return { kind: "ship", name: "The Shell Town" };
      return null;
    }
    function atPort() {
      return Boolean(dockSpot());
    }

    // Begin with a catch, a sale and a find. Rotate in tools only once they are usable.
    function newQuest() {
      const level = state.level;
      const choices = ["catch", "sell", "raise", "variety"];
      if (level >= NET_LEVEL) choices.push("net");
      if (level >= HARPOON_LEVEL) choices.push("haul");
      if (level >= 10) choices.push("sink");
      const opening = state.quests.length < 3 && level < NET_LEVEL;
      const free = choices.filter(kind => !state.quests.some(q => q.kind === kind));
      const kind = free[opening ? 0 : Math.floor(random() * free.length)];
      const need = { catch: Math.min(8, 4 + Math.floor(level/8)), sell: level < 4 ? 1 : 3, raise: 1, variety: 3,
        net: 4, haul: 1, sink: 2 }[kind];
      const effort = kind === "sink" || kind === "haul" ? 2 : 1;
      return { id: "q" + Math.floor(random() * 1e9).toString(36), kind, need, have: 0,
        reward: { crowns: (14 + level * 3) * effort, xp: (8 + level * 2) * effort,
          material: tasks[kind].material, amount: kind === "raise" ? 1 : 3 } };
    }
    function receipt(title, reward) {
      state.receipts.unshift({title, reward});
      state.receipts.length = Math.min(4, state.receipts.length);
    }
    function questTick(kind, id, n = 1) {
      state.quests.forEach((quest, slot) => {
        if (kind === "catch" && quest.kind === "variety") {
          if (quest.kinds?.includes(id)) return;
          quest.kinds = [...(quest.kinds || []), id];
        } else if (quest.kind !== kind || (quest.species && quest.species !== id)) return;
        quest.have = Math.min(quest.need, quest.have + n);
        if (quest.have < quest.need) return;
        quest.done = true;
        state.credits += quest.reward.crowns;
        if (quest.reward.material) state.materials[quest.reward.material] += quest.reward.amount;
        quest.reward.xp = gainXp(quest.reward.xp);
        receipt(taskName(quest), quest.reward);
        state.quests[slot] = newQuest();
        signal("quest", taskName(quest) + " complete", { x: state.boat.x, y: state.boat.y, quest });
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
        id, starts: restock.get(id) || 0, species: kind, x, y, angle, size: data.boss || data.hostile || data.vessel ? data.size : Math.min(data.size, 420), depth, baseX: x, baseY: y, heading: angle, phase,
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
      if (!data.boss && !data.hostile && !marks.has(id + "/shiny") && hash(Math.round(x) + 7, Math.round(y) - 3, salt ^ 99173) < 0.04) item.shiny = true;
      // Its level: the danger of the water it was dealt into, a little either way, held inside its species' band.
      if (data.role) {
        const water = biomeAt(x, y), far = Math.hypot(x, y);
        if (isGround(water, far) && !data.rare && !heavy(data) && PREY.has(data.role)) item.showing = .58;
        const wobble = (hash(Math.round(x) - 5, Math.round(y) + 9, salt ^ 40213) - 0.5) * 3;
        const younger = hash(Math.round(x) + 41, Math.round(y) - 43, salt ^ 30011) * 10 * clamp((far - HOME_JOIN) / 5000, 0, 1);
        item.level = clamp(Math.round(dangerAt(water, far) + wobble - younger), data.level, data.levelMax);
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
      } else if (data.hostile) {
        // A pirate is as strong as the water it was dealt into (see `PIRATES`).
        item.level = pirateLevelAt(kind, biomeAt(x, y), Math.hypot(x, y));
        item.hp = item.maxHp = pirateHealth(kind, item.level);
      } else item.level = data.level || 1;
      return item;
    }
    // A chief (see `CHIEF_STYLES`): `spec` is what the atlas worked out for it ({ id, x, y, angle, species, name, level, style }).
    function makeChief(spec, extra) {
      const data = species[spec.species], item = entity(spec.id, spec.species, spec.x, spec.y, spec.angle || 0, seed, { age: "alpha", grown: 1 });
      const size = clamp(data.size * CHIEF_SIZE, 90, 320);
      Object.assign(item, { chief: true, name: spec.name, level: spec.level, style: spec.style, size, scaleOf: size / data.size, shiny: false, showing: 0.75, temper: "calm",
        leader: null, group: spec.id, engaged: false, downed: false, sealed: false, stagePhase: 1, threat: threatOf(spec.level, state.level) });
      delete item.strain;
      item.hp = item.maxHp = chiefHealth(spec.level);
      return Object.assign(item, extra);
    }
    // The landmark of a gauntlet: where its three stages are and which are cleared. The renderer's set piece reads it.
    // (Declared as functions, not constants: the first chunks are dealt before this line is reached.)
    function stageDone(trial, n) { return marks.has("trial:" + trial + "/" + n); }
    function trialMark(trial) {
      const stages = trial.stages.map((stage, n) => ({ x: stage.x, y: stage.y, radius: stage.radius, chief: stage.species, name: stage.name, level: stage.level, cleared: stageDone(trial.id, n) }));
      return { id: trial.id, kind: "gauntlet", x: trial.x, y: trial.y, angle: trial.angle, scale: 1, name: trial.name, stages, final: trial.boss, finalId: trial.bossId, lair: { ...trial.lair },
        cleared: stages.every((stage) => stage.cleared) };
    }
    // Shut: a stage whose stage before still stands, or the boss at the end while any of the three does.
    // A ship or a fort under a crew's colours: `crew` is the crew's id, `crewLook` the crew itself (name, colors,
    // emblem, pattern, base...). And whether that crew's base has been broken on this voyage.
    function flyColours(item, crew) {
      if (crew) { item.crew = crew.id; item.crewLook = crew; }
      return item;
    }
    // The ships sailing with a lead ship are small fry: a tenth of its strength, and a tenth of its shot and ram.
    function lesser(ship, lead) {
      ship.under = lead.species;
      ship.level = ship.placeLevel = lead.level;
      ship.hp = ship.maxHp = Math.max(1, Math.round(lead.maxHp * ESCORT));
      return ship;
    }
    const pirateBlow = (item, what) => (item.under ? pirateHarm(item.under, item.level, what) * ESCORT : pirateHarm(item.species, item.level, what));
    function crewBroken(crew) { return Boolean(crew) && marks.has("broken:" + crew.id); }
    function sealedNow(item) { return item.chief ? item.stage > 0 && !stageDone(item.trial, item.stage - 1) : ![0, 1].every((n) => stageDone(item.trial, n)); }
    // Where the land comes up when a guardian falls: beside its water, not on top of it.
    function trialIsle(id, stage, n) {
      const a = stage.angle + (n ? -1.7 : 1.7);
      return { id: id + "/isle" + n, x: stage.x + Math.cos(a) * 210, y: stage.y + Math.sin(a) * 210, size: 150 + n * 50, angle: stage.angle, radius: (150 + n * 50) * 0.33, variant: n };
    }
    // One mark on an ordinary animal or a pirate (see `MARKS`): a name, a level or two, and it is up to be seen.
    function brand(item, key) {
      const row = MARKS[key], data = species[item.species];
      if (!row || item.chief || item.mark) return item;
      item.mark = key;
      item.name = row.name + " " + data.name;
      if (!data.hostile) {
        item.level = Math.min(MAX_LEVEL, (item.level || 1) + 2);
        item.showing = key === "lanternlit" ? 0.3 : 0.7;
        if (key === "lanternlit") item.period = 16;
        if (key === "gilded") item.temper = "elusive";
      }
      return item;
    }

    function generateChunk(cx, cy) {
      const cells = { schools: [], creatures: [], islands: [], landmarks: [], digs: [] };
      const room = (index, salt) => hash(cx * 93 + index * 113, cy * 77 + index * 357, seed ^ salt);
      // What the atlas has put in or near this chunk comes first: a sea's lair and its one port. Nothing dealt by
      // chance may stand within LAIR_CLEAR of a lair (780 of a drowned city) or crowd a port.
      const fixed = atlas.around((cx + 0.5) * CHUNK, (cy + 0.5) * CHUNK, CHUNK * 0.71 + 1100);
      const here = (spot) => Math.floor(spot.x / CHUNK) === cx && Math.floor(spot.y / CHUNK) === cy;
      const crowds = (x, y, pad = 0) => fixed.lairs.some((lair) => Math.hypot(lair.x - x, lair.y - y) < (lair.kind === "metropolis" ? 780 : LAIR_CLEAR) + pad) ||
        fixed.ports.some((port) => port.kind !== "home" && Math.hypot(port.x - x, port.y - y) < 330 + pad) ||
        fixed.spots.some((spot) => Math.hypot(spot.x - x, spot.y - y) < spot.clear + pad) || gravesNear(x, y, GRAVE_R + 80 + pad).length > 0 ||
        realmsOf(seed).some((z) => Math.hypot(z.x - x, z.y - y) < z.r + pad);
      // The strange places' own ground: the empty island in the middle of the village, the traders' rock in the cove.
      for (const zone of realmsOf(seed)) {
        if (zone.id === "village" && here(zone)) cells.islands.push({ id: "realm/village", x: zone.x, y: zone.y, size: 210, angle: 0.7, radius: 69, variant: 0, feature: null });
        // Those that have moved into the village, lying round its empty rock.
        if (zone.id === "village" && here(zone)) ["reedcaiman", "gardenocto", "reedcaiman", "gardenocto", "rootcroc", "mudbaron", "reedcaiman", "gardenocto"].forEach((id, i) => {
          if (!species[id]) return;
          const a = i * 2.4 + 0.5, far = 165 + (i % 3) * 55, lead = "realm/village/" + i;
          const made = entity(lead, id, zone.x + Math.cos(a) * far, zone.y + Math.sin(a) * far, a + 1.6, seed, { age: "adult", group: lead, leader: null });
          made.basks = true;
          cells.creatures.push(made);
        });
        // The frogs' own rock, with their master's statue on it.
        if (zone.id === "frogs" && here(zone)) cells.islands.push({ id: "realm/frogs", x: zone.x, y: zone.y, size: 230, angle: 1.9, radius: 76, variant: 0, feature: null });
        // Old bones lie on the bed of the unlit sea.
        if (zone.id === "night") [[330, 210, 0.6, 1.3], [-470, -300, 2.5, 1.1]].forEach(([dx, dy, angle, scale], i) => {
          if (here({ x: zone.x + dx, y: zone.y + dy })) cells.landmarks.push({ id: "realm/night/bones" + i, kind: "bones", x: zone.x + dx, y: zone.y + dy, angle, scale });
        });
        const stall = { x: zone.x + 250, y: zone.y - 120 };
        if (zone.id === "cove" && here(stall)) cells.islands.push({ id: "realm/cove", x: stall.x, y: stall.y, size: 170, angle: 2.4, radius: 170 * 0.33, variant: 0, feature: "trader", port: true });
      }
      for (const port of fixed.ports) {
        if (!here(port) || port.kind === "home") continue;
        if (port.kind === "island") cells.islands.push({ id: port.id, x: port.x, y: port.y, size: 176, angle: port.angle, radius: 176 * 0.33, variant: 0, feature: "trader", port: true });
        else cells.creatures.push(entity(port.id, "merchant", port.x, port.y, port.angle, seed));
      }
      for (const lair of fixed.lairs) {
        if (!here(lair)) continue;
        const a = lair.angle;
        cells.landmarks.push({ id: lair.id, kind: lair.kind, x: lair.x, y: lair.y, angle: a, scale: lair.kind === "bones" ? 1.25 : 1, lair: true, boss: lair.boss, sea: lair.sea });
        // The Kept One lies behind its gate, the Custodian at the middle of its city with four wardens walking the streets.
        const at = lair.kind === "gate" ? [lair.x + 70 * Math.sin(a), lair.y - 70 * Math.cos(a)] : lair.kind === "metropolis" ? [lair.x + 126 * (Math.cos(a) - Math.sin(a)), lair.y + 126 * (Math.sin(a) + Math.cos(a))] : [lair.x, lair.y];
        if (!LAIR_HOLDS.has(lair.boss)) continue;
        const boss = entity(lair.bossId, lair.boss, at[0], at[1], a, seed);
        boss.level = lair.level;
        boss.hp = boss.maxHp = bossHealth(lair.boss, lair.level);
        boss.lair = lair.id;
        // A lair at the end of a gauntlet: its boss is shut in until the three stages are down (`sealedNow`).
        const way = fixed.trials.find((trial) => trial.bossId === lair.bossId);
        if (way) { boss.trial = way.id; boss.sealed = sealedNow(boss); }
        cells.creatures.push(boss);
        if (lair.kind === "metropolis") for (let n = 0; n < 4; n++) cells.creatures.push(entity(lair.id + "/warden" + n, "rustwarden", lair.x + Math.cos(n * 1.7 + 1) * 380, lair.y + Math.sin(n * 1.7 + 1) * 380, n, seed));
      }
      // The way in to a lair: the landmark at its middle, and a chief at each stage.
      for (const trial of fixed.trials) {
        if (here(trial)) cells.landmarks.push(trialMark(trial));
        trial.stages.forEach((stage, n) => {
          const isle = trialIsle(trial.id, stage, n);
          if (here(isle) && stageDone(trial.id, n)) cells.islands.push(isle);
          if (!here(stage)) return;
          const chief = makeChief(stage, { trial: trial.id, stage: n });
          chief.sealed = sealedNow(chief);
          cells.creatures.push(chief);
        });
      }
      // (No pirate and no sea chief keeps to the strange places or their edges.)
      const haunted = (spot, pad = 500) => realmsOf(seed).some((z) => Math.hypot(z.x - spot.x, z.y - spot.y) < z.r + pad);
      for (const chief of fixed.chiefs) if (here(chief) && !haunted(chief)) cells.creatures.push(makeChief(chief));
      for (const npc of fixed.npcs) if (here(npc)) cells.creatures.push(Object.assign(entity(npc.id, npc.species, npc.x, npc.y, npc.angle, seed), { npc: npc.npc, name: npc.name }));
      // Pirates live only in pirate water (`PIRATE_SEAS`): one patrol on its beat, and now and then a fort on a rock of its own.
      // Each pirate sea has one crew (`crewOf`): its base, a fort on a rock, and its patrol, which sails out from the
      // base and round by its beat and back. A crew whose base has been broken is gone for the voyage.
      for (const fort of fixed.forts) {
        if (!here(fort) || crewBroken(fort.crew) || haunted(fort, 700)) continue;
        cells.islands.push({ id: fort.id, x: fort.x, y: fort.y, size: fort.size, angle: fort.angle, radius: fort.size * 0.33, variant: 1, feature: "fort", crew: fort.crew.id, name: fort.crew.baseName });
        const guns = flyColours(entity(fort.id + "/fort", "fort", fort.x, fort.y, fort.angle, seed), fort.crew);
        guns.size = fort.size * 0.8;
        guns.base = true;
        guns.name = fort.crew.baseName;
        // (A base is three times as stout as a fort was, and two levels over its water.)
        guns.level = Math.min(MAX_LEVEL, guns.level + BASE_OVER);
        guns.hp = guns.maxHp = Math.round(pirateHealth("fort", guns.level) * BASE_TOUGH);
        cells.creatures.push(guns);
      }
      for (const patrol of fixed.patrols) {
        if (!here(patrol) || crewBroken(patrol.crew) || haunted(patrol, 1100) || haunted(patrol.crew.base, 700)) continue;
        // The beat is a round that touches the base at one end and the patrol's station at the other.
        const home = patrol.crew.base, span = Math.hypot(patrol.x - home.x, patrol.y - home.y);
        const beat = { x: (patrol.x + home.x) / 2, y: (patrol.y + home.y) / 2, r: Math.max(PATROL_BEAT, span / 2 - 110) };
        // (Slow enough round that the cutter, at its patrol pace, keeps to the round however wide it is.)
        beat.rate = Math.min(0.07, species.corsair.speed * 0.36 / beat.r);
        let leadShip = null;
        ["corsair", "raider", "raider"].slice(0, 1 + patrol.crew.raiders).forEach((kind, k) => {
          const a = patrol.angle + k * 2.1, ship = flyColours(entity(patrol.id + "/" + k, kind, patrol.x + Math.cos(a) * (k ? 130 : 0), patrol.y + Math.sin(a) * (k ? 130 : 0), patrol.angle, seed), patrol.crew);
          if (!k) ship.name = patrol.crew.captain + " of " + (patrol.crew.name.startsWith("The ") ? "the " + patrol.crew.name.slice(4) : patrol.crew.name);
          ship.beat = beat;
          ship.slot = k;
          if (k) lesser(ship, leadShip); else leadShip = ship;
          // One patrol in three has a marked ship in it (see `MARKS`).
          if (k === 1 && room(94, 23) < 0.34) brand(ship, MARK_KEYS.filter((key) => !MARKS[key].animal)[Math.floor(room(95, 29) * 5)]);
          cells.creatures.push(ship);
        });
      }
      for (let i = 0; i < 5; i++) {
        const x = (cx + 0.10 + room(i, 2168) * 0.80) * CHUNK;
        const y = (cy + 0.10 + room(i, 5302) * 0.80) * CHUNK;
        if (x * x + y * y < 690 * 690) continue;
        const biome = biomeAt(x, y);
        const draw = room(i, 4099);
        const heading = room(i, 864) * TAU;
        const id = cx + "/" + cy + "/" + i;
        if (i === 4 && draw > 0.28 && ["shelf", "kelp", "shoal", "reef", "mangrove", "marsh"].includes(biome)) {
          const size = 62 + room(i, 642) * 180;
          // Some islands are worth landing at: a chest, or a beach of turtles.
          const pick = room(i, 7717);
          // (Neither a trader's landing nor a fort is left to chance any more: the atlas places each sea's one port,
          // and a pirate sea's one fort. Nothing hostile is dealt by the chunk at all.)
          const feature = size < 96 ? null : pick < 0.14 ? "chest" : pick < 0.36 ? "turtles" : null;
          if (crowds(x, y, size * 0.5 + 60) || cells.islands.some((island) => distance(island, { x, y }) < island.radius + size * 0.33 + 90)) continue;
          cells.islands.push({ id, x, y, size, angle: heading, radius: size * 0.33, variant: draw < 0.56 ? 0 : 1, feature });
        }
      }
      // Things left on the sea floor, and the one-of-a-kind animals that keep to them.
      // (Three chunks in ten, fewer in quiet water; it was four in ten everywhere.)
      const lively = livelyAt((cx + 0.5) * CHUNK, (cy + 0.5) * CHUNK);
      if (room(21, 911) < 0.3 * Math.min(1, lively)) {
        const x = (cx + 0.2 + room(22, 17) * 0.6) * CHUNK;
        const y = (cy + 0.2 + room(22, 29) * 0.6) * CHUNK;
        const clear = !cells.islands.some((island) => distance(island, { x, y }) < island.size * 0.5 + 150) && !crowds(x, y, 160);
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
          !cells.landmarks.some((mark) => distance(mark, { x, y }) < 210) && !crowds(x, y, -120);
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
      const slots = realmIn(seed, mx, my) ? 3 : Math.floor(density) + (room(7, 4569) < density % 1 ? 1 : 0);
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
          const zone = realmIn(seed, x, y);
          // The unlit sea is nearly empty: what little there is should be met one at a time.
          if (zone?.id === "night" && room(index, 4441) > 0.22) break;
          const here = zone ? { species: REALM_FAUNA[zone.id].filter(([id]) => species[id]).map(([id, weight]) => ({ id, weight, role: "own" })) } : ecologyOf(biomeAt(x, y), x, y);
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
          const alpha = !zone && !data.legend && room(index, 2711) < (habit === "herd" ? 1 / 3 : ALPHA_CHANCE);
          const young = habit === "family" ? count - 1 : habit === "herd" ? 1 + Math.floor(room(index, 3301) * 2) : 0;
          const grown = habit === "school" ? 0.85 + room(index, 4703) * 0.3 : undefined;
          const list = zone || data.rare || !PREY.has(data.role) ? cells.creatures : cells.schools;
          for (let k = 0; k < count; k++) {
            // The rest are dealt round the first, a body length or two away, and follow it from then on.
            const a = heading + k * 2.4, r = k ? 30 + data.size * 0.35 + room(index + k, 313) * 34 : 0;
            const kin = { age: k === 0 ? (alpha ? "alpha" : "adult") : k >= count - young ? "baby" : "adult", group: lead, leader: k ? lead : null, grown: k === 0 && alpha ? undefined : grown };
            const made = entity(k ? lead + "." + k : lead, pick.id, x + Math.cos(a) * r, y + Math.sin(a) * r, heading + (room(index + k, 67) - 0.5), seed, kin);
            // (The cove's own animals lie out of sight until the boat is nearly over them; only their glow gives them away.)
            if (zone && (zone.id === "cove" || zone.id === "night")) made.lurk = true;
            // (In the drowned village they lie about in the open, among the roofs.)
            else if (zone) made.basks = true;
            list.push(made);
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
      state.landmarks = [...fixedLandmarks, ...gravesNear(state.boat.x, state.boat.y, (SCENERY_REACH + 1) * CHUNK + GRAVE_R)];
      state.digs = [...fixedDigs, ...guests.digs];
      state.schools.push(...guests.schools);
      state.creatures.push(...guests.creatures);
      // Rock and ruins are loaded from further off than life is (`SCENERY_REACH` chunks against `LIFE_REACH`), so that
      // nothing solid is ever made inside what the camera can see, even pulled back over a lair.
      for (let y = cy - SCENERY_REACH; y <= cy + SCENERY_REACH; y++) {
        for (let x = cx - SCENERY_REACH; x <= cx + SCENERY_REACH; x++) {
          const key = x + "," + y;
          if (!chunks.has(key)) chunks.set(key, generateChunk(x, y));
          const cells = chunks.get(key);
          state.islands.push(...cells.islands);
          state.landmarks.push(...cells.landmarks);
          if (Math.abs(x - cx) > LIFE_REACH || Math.abs(y - cy) > LIFE_REACH) continue;
          state.schools.push(...cells.schools);
          state.creatures.push(...cells.creatures);
          state.digs.push(...cells.digs);
        }
      }
      for (const dig of state.digs) {
        if (marks.has("dig:" + dig.id)) { dig.done = true; dig.progress = 1; }
        if (charted.has(dig.id)) dig.marked = dig.found = true;
      }
      if (chunks.size > 260) {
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
        item.spent = marks.has(item.id) || Boolean(state.slain[item.id]);
        entities.set(item.id, item);
      }
      // A fish on the line goes where the boat drags it, even out of the water it was dealt into.
      if (held && !entities.has(held.id)) { state.creatures.push(held); entities.set(held.id, held); }
    }

    function chance(item) {
      item.rs = (Math.imul(item.rs, 1664525) + 1013904223) >>> 0;
      return item.rs / 4294967296;
    }

    const {advance, swim} = globalThis.HushNavigation.create({state, species, turn, clamp});

    // Something frightened it: a hull coming fast, or shot landing close. Bottom animals dig in; the rest run.
    function scare(item, seconds) {
      // (A chief is afraid of nothing, and nothing with chum in its nose minds the boat.)
      if (item.chief || item.lured > state.time) return;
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
      if (item.species === "merchant" && !(state.event?.kind === "merchantInTrouble")) {
        // It sleeps in its shell where it stands. A boat inside 340 wakes it (and keeps it up out to 520); it gets up and walks slowly to the
        // boat, stops alongside and never turns on the spot; left alone for a while it walks home and sleeps again.
        const boat = state.boat, d = distance(item, boat), wake = d < (item.roused ? 520 : 340) && !(state.wrecked > 0);
        item.calm = wake ? 0 : (item.calm || 0) + dt;
        if (wake) item.roused = true; else if (item.calm > 14) item.roused = false;
        item.wakeT = clamp((item.wakeT || 0) + (item.roused ? dt / 3 : -dt / 5), 0, 1);
        let gx = 0, gy = 0, go = false;
        if (item.roused && item.wakeT >= 1 && d > 150 + item.size * TRADER_R) { gx = boat.x - item.x; gy = boat.y - item.y; go = true; }
        else if (!item.roused && Math.hypot(item.baseX - item.x, item.baseY - item.y) > 40) { gx = item.baseX - item.x; gy = item.baseY - item.y; go = true; item.wakeT = Math.max(item.wakeT, 1); }
        item.asleep = !item.roused && !go;
        if (go) swim(item, roundRock(item, Math.atan2(gy, gx), data.speed, Math.hypot(gx, gy)), data.speed, dt, 0.35, 0.8);
        else { item.v *= Math.exp(-dt * 2.5); if (item.v > 0.5) { item.x += Math.cos(item.angle) * item.v * dt; item.y += Math.sin(item.angle) * item.v * dt; } else item.v = 0; }
        return;
      }
      if (data.vessel) {
        const a = state.time * 0.02 + item.phase, near = distance(item, state.boat) < 260;
        const gx = item.baseX + Math.cos(a) * 280 - item.x, gy = item.baseY + Math.sin(a) * 280 - item.y;
        swim(item, roundRock(item, Math.atan2(gy, gx), data.speed, Math.hypot(gx, gy)), near ? 0 : data.speed, dt, 0.5, 1.2);
        return;
      }
      if (item.ambush && !item.engaged) {
        item.buried = 0;
        item.act = "rest";
        if (!item.downed && Math.hypot(item.home.x - item.x, item.home.y - item.y) > 20) swim(item, Math.atan2(item.home.y - item.y, item.home.x - item.x), 60, dt, 1, 1.5);
        else item.v = 0;
        return;
      }
      if (data.hostile) return prowl(item, data, dt);
      if (item.stalker) return stalk(item, data, dt);
      if (data.boss) return lurk(item, data, dt);
      if (item.chief) {
        // Roused, it fights the way a boss does, with the moves its body has; beaten down, it lies on the water.
        if (item.engaged) {
          bossFight(item, data, dt);
          if (item.ambush) {
            const roam = AMBUSH[item.ambush].roam, off = Math.hypot(item.x - item.home.x, item.y - item.home.y);
            if (off > roam) { item.x = item.home.x + (item.x - item.home.x) * roam / off; item.y = item.home.y + (item.y - item.home.y) * roam / off; }
          }
          return;
        }
        if (item.downed) { item.v = 0; item.act = "rest"; item.buried = 0; return; }
        item.hide = item.nap = item.alarm = 0;
      }
      const profile = swimProfiles[data.motion];
      const cruise = (14 + (profile?.pace ?? (data.size > 200 ? 0.19 : 0.34)) * 62) * (item.radiant ? RADIANT_PACE : 1);
      const boat = state.boat;
      const hooked = state.line?.targetId === item.id;
      // (A radiant does not bury itself or lie up: it is there to be seen.)
      if (item.radiant) item.hide = item.nap = 0;
      // On the iron: it swims for its place at the end of the rope, the way it is dragging (see `maintainHaul`).
      if (state.haul?.id === item.id) {
        const haul = state.haul, px = boat.x + haul.pull[0] * haul.length, py = boat.y + haul.pull[1] * haul.length, off = Math.hypot(px - item.x, py - item.y);
        item.hide = item.nap = item.alarm = 0;
        item.buried = 0;
        item.act = haul.phase === "ram" ? "charge" : "flee";
        if (haul.phase === "ram") swim(item, Math.atan2(boat.y - item.y, boat.x - item.x), 0, dt, 5, 8);
        else if (off > 6) swim(item, Math.atan2(py - item.y, px - item.x), Math.min(400, off * 5 + haul.speed), dt, 6, 8);
        else swim(item, Math.atan2(haul.pull[1], haul.pull[0]), haul.speed, dt, 6, 8);
        return;
      }
      // Quiet gear can only reduce the largest hearing radius. Distant swimmers
      // still move and surface normally but don't need the boat's loadout or speed.
      const earshot = item.radiant ? RADIANT_WARY : 190;
      if (!hooked && state.wrecked <= 0 && Math.abs(item.x - boat.x) <= earshot &&
          Math.abs(item.y - boat.y) <= earshot && Math.hypot(boat.vx, boat.vy) > (rig().look.mount ? 95 : 58) &&
          !((item.species === "reeffry" || data.shoal) && hasSet(state, sets[1]))) {
        const wary = item.radiant ? RADIANT_WARY : (item.bottom ? 120 : item.temper === "elusive" ? 190 : 105) * (1 - Math.min(1, rig().quiet + perks().quiet) * 0.7);
        if (distance(item, boat) < wary) scare(item, item.radiant ? 1 : item.temper === "elusive" ? 3.2 : 1.4);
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
        swim(item, item.angle + Math.sin(state.time * 3 + item.phase) * 0.7, cruise * 0.3, dt, 2);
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
      const far = Math.hypot(x - item.x, y - item.y);
      if (far < 10) return;
      const aim = Math.atan2(y - item.y, x - item.x);
      // (A ship goes round rock that is in its way; nothing that swims needs to.)
      swim(item, species[item.species].hostile ? roundRock(item, aim, speed, far) : aim, speed, dt, 2.2, 3);
    }
    // Raiders ram. Boats with guns hold off, circle and shell the water where the hull is heading.
    function prowl(item, data, dt) {
      const boat = state.boat;
      const dx = boat.x - item.x, dy = boat.y - item.y, range = Math.hypot(dx, dy) || 1;
      const safe = atPort() || state.wrecked > 0;
      const sight = data.sight * (1 - perks().stealth);
      // Level honesty: one six or more levels over the player has better things to do until it is shot at, and one
      // five or more under turns and runs (a fort, which cannot, holds its fire).
      const over = item.level - state.level, aloof = over >= THREAT_RED && !item.provoked, timid = over <= -THREAT_UNDER && !item.provoked;
      if (!safe && range < sight && !aloof) item.alert = true;
      if (safe || range > sight * 1.7) item.alert = false;
    // Too far from its own water: it turns back, and does not look for a while.
    const from = item.beat || { x: item.baseX, y: item.baseY };
    if (Math.hypot(item.x - from.x, item.y - from.y) > PIRATE_ROAM) item.homing = state.time + 14;
    if (state.time < (item.homing ?? 0)) item.alert = false;
      // Its crew: met for the first time (a ship that has seen the boat, or the base come into view), and where home is.
      const crew = item.crewLook, home = crew && !crewBroken(crew) ? crew.base : null;
      if (crew && !item.routed) {
        if (!data.speed && item.base && range < 760 && !marks.has("seen:" + crew.id)) {
          marks.add("seen:" + crew.id);
          signal("crew", crew.baseName + ": " + crew.name + " sail from here.", { stage: "base", id: crew.id, name: crew.name, crew, level: item.level, x: item.x, y: item.y });
        }
        if (data.speed && item.alert && !marks.has("met:" + crew.id)) {
          marks.add("met:" + crew.id);
          signal("crew", crew.name + ". " + crew.captain + " commands them.", { stage: "sight", id: crew.id, name: crew.name, crew, level: item.level, x: item.x, y: item.y });
        }
      }
      // Its base is gone: it runs from the boat, and once out of sight it is gone too.
      if (item.routed && data.speed) {
        steer(item, item.x - dx, item.y - dy, data.speed, dt);
        if (range > 1000) mark(item);
        return;
      }
      // What one of its shells weighs: a share of a hull of its own level, the level rule, and a third more if it carries a mark.
      const shell = () => Math.max(1, Math.round(pirateBlow(item, "shell") * levelEdge(item.level, state.level).harm * (item.mark ? MARK_HARM : 1)));
      if (item.alert && item.mark) markTrick(item, dt);
      if (!data.speed) {
        // A fort stays where it was built and simply shoots.
        if (item.alert && !timid && state.time > (item.attackAt ?? state.time + 1.2)) {
          item.attackAt = state.time + data.reload;
          const flight = 1.25 + range / 620;
          for (let k = 0; k < data.guns; k++) lob({ kind: "shell", fromX: item.x, fromY: item.y, x: boat.x + boat.vx * flight * 0.8 + (k - 0.5) * 60, y: boat.y + boat.vy * flight * 0.8 - (k - 0.5) * 40,
            life: flight + k * 0.2, radius: 36, damage: shell(), enemy: true, species: item.species });
          signal("volley", "", { x: item.x, y: item.y, species: item.species });
        } else if (item.attackAt === undefined) item.attackAt = state.time + 1.2;
        return;
      }
      if (!item.alert) {
        // A patrol sails its beat, the cutter leading; anything else idles round where it was put.
        if (item.beat) {
          const a = state.time * (item.beat.rate ?? 0.07) - (item.slot || 0) * 0.3;
          steer(item, item.beat.x + Math.cos(a) * item.beat.r, item.beat.y + Math.sin(a) * item.beat.r, data.speed * 0.45, dt);
          return;
        }
        const a = state.time * 0.12 + item.phase;
        steer(item, item.baseX + Math.cos(a) * 90, item.baseY + Math.sin(a) * 90, data.speed * 0.4, dt);
        return;
      }
      if (timid || (item.mark === "gilded" && !item.caughtUp)) {
        steer(item, item.x - dx, item.y - dy, data.speed * (item.mark === "gilded" ? 1.15 : 1), dt);
        return;
      }
      // Badly hurt, it falls back on its base (where the fort's guns cover it); one with guns keeps firing as it goes.
      const retreat = false;   // no pirate breaks off: what is shot can be sunk
      if (retreat && !data.guns) { steer(item, home.x, home.y, data.speed, dt); return; }
      if (!data.guns) {
        if (state.time < (item.veer ?? 0)) steer(item, item.x - dx, item.y - dy, data.speed, dt);
        else steer(item, boat.x, boat.y, data.speed, dt);
        if (range < 62 && state.time > (item.attackAt ?? 0)) {
          item.attackAt = state.time + 3;
          item.veer = state.time + 1.7;
          damage(Math.round(pirateBlow(item, "ram") * levelEdge(item.level, state.level).harm * (item.mark ? MARK_HARM : 1)), item, "A raider rammed the hull", "ram");
        }
        return;
      }
      const side = item.phase > Math.PI ? 1 : -1;
      if (retreat) steer(item, home.x, home.y, data.speed, dt);
      else steer(item, boat.x - dx / range * data.reach - dy / range * side * 130, boat.y - dy / range * data.reach + dx / range * side * 130, data.speed, dt);
      if (range < data.reach * 1.7 && state.time > (item.attackAt ?? state.time + 1.2)) {
        item.attackAt = state.time + data.reload;
        const flight = 1.25 + range / 620;
        for (let k = 0; k < data.guns; k++) {
          const off = (k - (data.guns - 1) / 2) * 62;
          lob({ kind: "shell", fromX: item.x, fromY: item.y, x: boat.x + boat.vx * flight * 0.8 - dy / range * off, y: boat.y + boat.vy * flight * 0.8 + dx / range * off,
            life: flight + k * 0.16, radius: 36, damage: shell(), enemy: true, species: item.species });
        }
        signal("volley", "", { x: item.x, y: item.y, species: item.species });
      } else if (item.attackAt === undefined) item.attackAt = state.time + 1.2;
    }
    // What a marked thing does while it has the boat's attention (see `MARKS`). Lightning falls where the boat is
    // going; the tide-bound one draws the hull toward itself.
    function markTrick(item, dt) {
      const boat = state.boat;
      if (item.mark === "stormfed" && state.time >= (item.boltAt || 0) && state.wrecked <= 0 && distance(item, boat) < 520) {
        item.boltAt = state.time + 3.2 + chance(item) * 1.6;
        const lead = 1.1, harm = Math.max(1, Math.round(kitAt(item.level || 1).hull * 0.07 * levelEdge(item.level || 1, state.level).harm));
        hazard(item, "bolt", "circle", { x: boat.x + boat.vx * lead, y: boat.y + boat.vy * lead, radius: 62, warn: 1.1, live: 0.25, harm, name: item.name, mark: "stormfed" });
      }
      if (item.mark === "tidebound" && state.time >= (item.tideAt || 0) && distance(item, boat) < 340) {
        item.tideAt = state.time + 2;
        hazard(item, "tide", "circle", { radius: 340, warn: 0.2, live: 2, harm: 0, drag: 95, follow: true, name: item.name, mark: "tidebound" });
      }
    }

    // A sleeper lies still until the boat lingers over it or a hook wakes it. Awake, it fights the way its body can.
    function lurk(item, data, dt) {
      if (item.asleep) {
        // Eased, so one that has just gone back to sleep turns to its resting place instead of snapping to it.
        turn(item, item.heading + Math.sin(state.time * 0.07 + item.phase) * 0.25, dt, 1.2, 0.6);
        item.v = 0;
        // Watching, it drifts in under the hull; left alone, it goes back to where it sleeps.
        if (item.stalking) { if (distance(item, state.boat) > 60) steer(item, state.boat.x, state.boat.y, data.pace * 0.35, dt); }
        else if (Math.hypot(item.baseX - item.x, item.baseY - item.y) > 30) steer(item, item.baseX, item.baseY, Math.max(30, data.pace * 0.6), dt);
        return;
      }
      bossFight(item, data, dt);
    }

    // ---- a boss awake: marks on the water --------------------------------------------------------------------
    // `state.hazards` holds every mark: { id, kind, shape, x, y, radius, angle, length, width, spread, warn, t, live,
    // harm, from }. Until `t` reaches `warn` a mark is only a warning; from then until `warn + live` the boat takes
    // `harm` once if it is inside. The boss itself carries `attack` ({ kind, t, warn, live, x, y }: the move it is
    // making and where it is aimed), `stagePhase` (1, 2, 3), `hurt` (1 when hit, fading) and `stagger` (seconds left).
    let hazardId = 0, mercyUntil = 0, hangBackUntil = 0;
    const bossPlan = (item) => (item.chief ? CHIEF_STYLES[item.style] || CHIEF_STYLES.biter : BOSSES[item.species] || BOSSES.knotmother);
    // In a fight just now: a boss that is awake, or a chief that has been roused.
    // ---- stalkers ------------------------------------------------------------------------------------------------
    // Now and then, well away from home, a shark finds the boat: it circles, comes in, and rams. The gun answers it;
    // no hook or net will hold it. One at a time. Outrun it far enough and it gives up.
    //   STALK_FIRST / STALK_EVERY  seconds at sea before the first and between them;  STALK_FAR  from home;  STALK_LEVEL
    const STALK_FIRST = 135, STALK_EVERY = [260, 440], STALK_FAR = 1900, STALK_LEVEL = 4, STALK_LOSE = 700, STALK_STAY = 45;
    let stalkIn = STALK_FIRST, stalkOne = null;
    const sharks = Object.keys(species).filter((id) => species[id].plan === "shark" && !species[id].boss && !species[id].legend && !species[id].chief && !species[id].hostile);
    function dropStalker(text, extra) {
      const item = stalkOne;
      if (!item) return;
      stalkOne = null;
      stalkIn = STALK_EVERY[0] + random() * (STALK_EVERY[1] - STALK_EVERY[0]);
      mark(item);
      guests.creatures = guests.creatures.filter((other) => other !== item);
      if (state.foe?.id === item.id) state.foe = null;
      if (state.gunTarget === item.id) state.gunTarget = null;
      syncGuests();
      if (text) signal("notice", text, { x: item.x, y: item.y, species: item.species, ...extra });
    }
    function startStalker() {
      const boat = state.boat, level = clamp(Math.min(Math.round(ecologyOf(state.biome, boat.x, boat.y).level), state.level + LEVEL_OVER.alpha), STALK_LEVEL, MAX_LEVEL);
      // The sharks of these waters first; else any that is not far above them.
      const here = (residents[state.biome] || []).filter((id) => sharks.includes(id) && species[id].level <= level + 5);
      const any = sharks.filter((id) => (species[id].level || 1) <= level + 5);
      const pool = here.length ? here : any.length ? any : sharks;
      if (!pool.length) return false;
      const id = pool[Math.floor(random() * pool.length)], a = boat.angle + Math.PI + (random() - 0.5) * 1.6;
      const item = guest("s" + (++eventSeq), id, boat.x + Math.cos(a) * 420, boat.y + Math.sin(a) * 420, a + Math.PI);
      const hp = Math.max(4, Math.round(kitAt(level).dps * 6));
      item.size = Math.max(item.size, 165);  // (big enough to be seen coming)
      Object.assign(item, { stalker: { phase: "circle", t: 0, side: random() < 0.5 ? -1 : 1, age: 0, struck: false }, level, hp, maxHp: hp, name: "Hunting " + species[id].name, shown: 0.85, buried: 0, hide: 0, nap: 0 });
      stalkOne = item;
      guests.creatures.push(item);
      syncGuests();
      signal("notice", "Something is following you \u00b7 " + species[id].name + " \u00b7 use the gun", { x: item.x, y: item.y, species: id, stalker: true, danger: true });
      return true;
    }
    function stalk(item, data, dt) {
      const boat = state.boat, hunt = item.stalker, dx = item.x - boat.x, dy = item.y - boat.y, range = Math.hypot(dx, dy) || 1;
      const bearing = Math.atan2(dy, dx), sail = Math.hypot(boat.vx, boat.vy);
      hunt.t += dt;
      item.buried = 0;
      // Lying in wait among the stones: a slow turn in the dark.
      if (hunt.phase === "lurk") {
        item.act = "rest";
        swim(item, Math.atan2(item.home.y - item.y, item.home.x - item.x) + hunt.side * 1.45, 16, dt, 1.2, 1.2);
        return;
      }
      item.act = hunt.phase === "charge" ? "charge" : "prowl";
      if (hunt.phase === "circle") {
        // Round the boat, closing to two hundred units, a little faster than it is sailing.
        const to = { x: boat.x + Math.cos(bearing + hunt.side * 0.7) * 200, y: boat.y + Math.sin(bearing + hunt.side * 0.7) * 200 };
        swim(item, Math.atan2(to.y - item.y, to.x - item.x), Math.max(105, sail * 1.1), dt, 2.2, 3);
        if (hunt.t > 4.5 && range < 340) {
          Object.assign(hunt, { phase: "charge", t: 0, struck: false });
          signal("stalk", "", { id: item.id, species: item.species, stage: "charge", x: item.x, y: item.y });
        }
      } else if (hunt.phase === "charge") {
        swim(item, Math.atan2(boat.y - item.y, boat.x - item.x), Math.min(330, Math.max(210, sail * 1.35)), dt, 2.6, 3.5);
        if (!hunt.struck && range < 30 + item.size * 0.22) {
          hunt.struck = true;
          damage(Math.max(3, Math.round(kitAt(item.level).hull * 0.07 * levelEdge(item.level, state.level).harm)), item, the(data) + " rammed the hull", "ram");
        }
        if (hunt.struck || hunt.t > 2.6) Object.assign(hunt, { phase: "veer", t: 0, side: -hunt.side });
      } else {
        swim(item, bearing + hunt.side * 0.5, Math.max(140, sail * 0.9), dt, 2.0, 3);
        if (hunt.t > 2.2) Object.assign(hunt, { phase: "circle", t: 0 });
      }
    }
    // ---- the thirty lamps: fixed stars out from home, lit strictly in order ----------------------------------------
    // Each stands where the seed puts it, further and harder than the last, with its keeper under it. Only the next one
    // has a keeper in the water; nothing further on exists until this one burns.
    const lampKeepers = Object.keys(BOSSES).filter((id) => !["abyssworm", "custodian", "keptone"].includes(id))
      .sort((a, b) => (BOSS_TIER[a] ?? 3) - (BOSS_TIER[b] ?? 3));
    function lampSpot(i) {
      let [x, y] = lampFigure((seed % 628) / 100)[i];
      // No keeper comes up in one of the strange places: its lamp stands off beyond the edge.
      for (const zone of realmsOf(seed)) {
        const far = Math.hypot(x - zone.x, y - zone.y) || 1, clear = zone.r + 650;
        if (far < clear) { x = zone.x + (x - zone.x) / far * clear; y = zone.y + (y - zone.y) / far * clear; }
      }
      return { n: i, x, y, level: clamp(Math.round(4 + i * 1.6), 4, MAX_LEVEL), boss: lampKeepers[i % lampKeepers.length] };
    }
    let echo = null, keeper = null, guard = null, lampRest = Math.max(0, Number(save?.lampRest) || 0);
    function lampIsle(spot, k) {
      const a = spot.n * 2.3 + k * 2.6;
      return { id: "lamp" + spot.n + "/isle" + k, x: spot.x + Math.cos(a) * 320, y: spot.y + Math.sin(a) * 320, size: 150 + k * 50, angle: a, radius: (150 + k * 50) * 0.33, variant: k };
    }
    // A lit lamp can call its keeper back, for oil money: the same fight and the same three chests, with no lamp to light.
    const echoCost = (i) => 120 + lampSpot(i).level * 12;
    let echoHinted = -1;
    function callEcho(i, called) {
      const spot = lampSpot(i);
      echo = entity("lamp" + i + "/echo" + called, spot.boss, spot.x, spot.y, 0, seed ^ (i + 99));
      const hp = keeperHealth(spot, i);
      Object.assign(echo, { level: spot.level, hp, maxHp: hp, asleep: true, lampKeeper: true, lampNo: i });
      guests.creatures.push(echo);
      syncGuests();
      return echo;
    }
    function maintainEcho() {
      const boat = state.boat;
      // (Down, or left behind while it slept again: gone.)
      if (echo && (state.slain[echo.id] || (echo.asleep && distance(echo, boat) > 1900))) {
        guests.creatures = guests.creatures.filter((other) => other !== echo);
        echo = null;
        syncGuests();
      }
      for (let i = 0; !echo && i < state.lamps; i++) {
        if (i !== echoHinted && distance(lampSpot(i), boat) < 230) {
          echoHinted = i;
          signal("notice", "Cast at the lantern to call its keeper back \u00b7 " + echoCost(i) + " crowns", { x: boat.x, y: boat.y });
        }
      }
    }
    function lanternStruck(x, y) {
      for (let i = 0; i < state.lamps; i++) {
        const spot = lampSpot(i);
        if (distance(spot, { x, y }) > 70 || distance(spot, state.boat) > 420) continue;
        if (echo) return false;
        if (state.boss || state.foe) return refuse("Not while something else is fighting you", { x, y });
        const cost = echoCost(i);
        if (!pay({ credits: cost })) return refuse("Calling its keeper back costs " + cost + " crowns", { x, y });
        state.echoes += 1;
        signal("cast", "", { x: spot.x, y: spot.y, species: spot.boss });
        provoke(callEcho(i, state.echoes), true);
        return true;
      }
      return false;
    }
    function maintainLamp() {
      maintainEcho();
      const n = state.lamps;
      // Its keeper down, the lamp burns and the next star shows.
      if (state.slain["lamp" + n + "/keeper"] || (keeper && state.slain[keeper.id])) {
        guests.creatures = guests.creatures.filter((other) => other !== keeper);
        keeper = null;
        state.lamps = n + 1;
        state.lampStage = 0;
        // (A breather: some stars stand close, and the next keeper must not come up on the heels of the last.)
        lampRest = state.time + 75;
        signal("lamp", state.lamps < LAMPS ? "Lamp " + state.lamps + " burns. The next star shows." : "The last lamp burns.", { n: state.lamps, x: state.boat.x, y: state.boat.y });
        return;
      }
      // (A keeper left over from another lamp never stands in for this one.)
      if (keeper && keeper.id !== "lamp" + n + "/keeper") { guests.creatures = guests.creatures.filter((other) => other !== keeper); keeper = null; syncGuests(); }
      if (n >= LAMPS) { state.lamp = null; return; }
      const spot = lampSpot(n), range = Math.hypot(spot.x - state.boat.x, spot.y - state.boat.y);
      const road = n % 6 === 5, stage = road ? state.lampStage : 2;
      state.lamp = { n, x: spot.x, y: spot.y, level: spot.level, boss: spot.boss, name: species[spot.boss].name, range, road, stage };
      // (The isles of the guardians already down, put back after the sea round them was forgotten.)
      for (let k = 0; road && k < Math.min(2, state.lampStage); k++) if (range < 1500 && !state.islands.some((i) => i.id === "lamp" + n + "/isle" + k)) state.islands.push(lampIsle(spot, k));
      if (road && stage < 2) {
        if (guard && guard.downed) {
          guard = null;
          state.lampStage++;
          const isle = { ...lampIsle(spot, state.lampStage - 1), rose: state.time };
          state.islands.push(isle);
          signal("rise", "", { x: isle.x, y: isle.y, size: isle.size });
          signal("notice", state.lampStage < 2 ? "Land rises. The second guardian wakes." : "Land rises. The keeper is coming up.", { x: isle.x, y: isle.y });
          return;
        }
        if (!guard && range < 1100) {
          const a = n * 1.7 + stage * Math.PI;
          const spec = { id: "lamp" + n + "/guard" + stage, x: spot.x + Math.cos(a) * 170, y: spot.y + Math.sin(a) * 170, angle: a, radius: 330, level: clamp(spot.level - 3 + stage * 2, 3, MAX_LEVEL),
            ...chiefPick(biomeAt(spot.x, spot.y), hash(n, stage, seed ^ 5101), hash(stage, n, seed ^ 5103)) };
          guard = makeChief(spec, { lampGuard: true });
          guests.creatures.push(guard);
          entities.set(guard.id, guard);
          syncGuests();
        } else if (guard && range > 1900 && !guard.engaged) {
          guests.creatures = guests.creatures.filter((other) => other !== guard);
          guard = null;
          syncGuests();
        }
        return;
      }
      if (guard && !guard.visible) guard = null;
      if (!keeper && range < 1100 && state.time >= lampRest) {
        keeper = entity("lamp" + n + "/keeper", spot.boss, spot.x, spot.y, 0, seed ^ (n + 1));
        const hp = keeperHealth(spot, n);  // (the early ones are shorter fights, full strength by the twelfth)
        Object.assign(keeper, { level: spot.level, hp, maxHp: hp, asleep: true, lampKeeper: true });
        guests.creatures.push(keeper);
        syncGuests();
      } else if (keeper && range > 1900 && keeper.asleep) {
        guests.creatures = guests.creatures.filter((other) => other !== keeper);
        keeper = null;
        syncGuests();
      }
    }

    function maintainStalker(dt) {
      const boat = state.boat;
      if (stalkOne) {
        const item = stalkOne;
        item.stalker.age += dt;
        if (state.wrecked > 0 || state.sinking) return dropStalker("");
        if (distance(item, boat) > STALK_LOSE) return dropStalker("You have lost it");
        if (item.stalker.age > STALK_STAY && item.stalker.phase === "circle") return dropStalker(the(species[item.species]) + " loses interest");
        if (!state.foe) state.foe = { id: item.id, name: item.name, species: item.species, level: item.level, hp: item.hp, maxHp: item.maxHp, kind: "stalker", threat: item.threat,
          part: 1, stagger: 0, attack: item.stalker.phase === "charge" ? "charge" : null, trial: null, x: item.x, y: item.y };
        return;
      }
      if (state.level < STALK_LEVEL || state.wrecked > 0 || state.dockAt || state.haul || state.reel || state.spoils || state.foe || state.boss || isGround(state.biome, Math.hypot(boat.x, boat.y)) || distance(boat, state.port) < STALK_FAR) return;
      if (state.warded > state.time) return;
      if ((stalkIn -= dt * (state.companion ? 0.5 : 1)) <= 0 && !startStalker()) stalkIn = 30;
    }
    // Gone: killed, or driven off.
    function removeStalker(item, text, extra) {
      if (!item.stalker.pack) return dropStalker(text, extra);
      mark(item);
      guests.creatures = guests.creatures.filter((other) => other !== item);
      if (state.foe?.id === item.id) state.foe = null;
      if (state.gunTarget === item.id) state.gunTarget = null;
      syncGuests();
      if (text) signal("notice", text, { x: item.x, y: item.y, species: item.species, ...extra });
    }
    function fellStalker(item) {
      const level = item.level, crowns = 20 + level * 6, scale = 3 + Math.floor(level / 6), fiber = 2 + Math.floor(level / 8);
      state.credits += crowns;
      state.materials.scale += scale;
      state.materials.fiber += fiber;
      state.sunk++;
      gainXp(xpFor(30 + level * 6, level) * firstOf("stalker"));
      const data = species[item.species];
      removeStalker(item, the(data) + " is finished \u00b7 +" + crowns + " crowns \u00b7 +" + scale + " scales \u00b7 +" + fiber + " fiber", { loot: true });
    }

    // ---- things hiding in the terrain (see docs/ecosystem.md, "Hiding in the terrain") -------------------------
    // A tower with something wound round it, an island that is a whale, a serpent among the rocks: each is an alpha
    // with its own set piece (`item.ambush`), still until the boat comes close. An old antlered one gives a gift.
    // A pack lies in drowned ruins. One at a time, set ahead of the boat so it is sailed up to.
    const AMBUSH = {
      tower: { plans: ["squid"], name: "The Lantern Strangler", roam: 26, size: 300, line: "A light burns in a tower that nobody keeps" },
      isle: { plans: ["whale", "leviathan"], name: "The Wandering Isle", roam: 420, size: 320, line: "That island was not on the chart" },
      coil: { plans: ["eel", "coil"], name: "The Red Coil", roam: 110, size: 280, line: "The rocks ahead are very round" },
      elder: { plans: ["turtle"], name: "Old Antler", size: 150, line: "Something pale is resting ahead, and it is not afraid" },
      pack: { plans: ["shark", "croc"], line: "Old stones ahead, under the water" },
    };
    const AMBUSH_ORDER = ["pack", "tower", "isle", "coil", "elder"];
    const AMBUSH_FIRST = 40, AMBUSH_REST = [130, 230], AMBUSH_LOSE = 2200, AMBUSH_FROM = 3, PACK_SIZE = 4, PACK_WAKE = 270, ELDER_REACH = 130, AMBUSH_HOME = 1100;
    let ambushIn = AMBUSH_FIRST, ambushAt = seed % AMBUSH_ORDER.length, lurking = null;
    const ofPlan = (plans, biome) => {
      const all = Object.keys(species).filter((id) => plans.includes(species[id].plan) && !species[id].boss && !species[id].legend && !species[id].hostile && !species[id].vessel).sort();
      const here = all.filter((id) => (residents[biome] || []).includes(id));
      const pool = here.length ? here : all;
      return pool.length ? pool[Math.floor(random() * pool.length)] : null;
    };
    function ambushSpot() {
      const boat = state.boat;
      for (let tries = 0; tries < 16; tries++) {
        const a = boat.angle + (random() - 0.5) * (1 + tries * 0.35), r = 620 + random() * 160, x = boat.x + Math.cos(a) * r, y = boat.y + Math.sin(a) * r;
        if (Math.hypot(x, y) > AMBUSH_HOME && !state.islands.some((isle) => Math.hypot(isle.x - x, isle.y - y) < isle.radius + 260)) return { x, y, angle: a + Math.PI, biome: biomeAt(x, y) };
      }
      return null;
    }
    function setAmbush(kind, spot = ambushSpot()) {
      const spec = AMBUSH[kind];
      if (!spec || !spot) return false;
      const id = "hunt/" + kind + (state.challenges += 1), made = [];
      const level = clamp(state.level + Math.floor(random() * 3) - 1, 4, MAX_LEVEL);
      const type = ofPlan(spec.plans, spot.biome);
      if (!type) return false;
      if (kind === "pack") {
        const hp = Math.max(4, Math.round(kitAt(level).dps * 3));
        for (let k = 0; k < PACK_SIZE; k++) {
          const a = k * TAU / PACK_SIZE + random(), x = spot.x + Math.cos(a) * (60 + random() * 90), y = spot.y + Math.sin(a) * (60 + random() * 90);
          const item = entity(id + "/" + k, type, x, y, a + Math.PI / 2, seed ^ (state.challenges + k));
          Object.assign(item, { challenger: true, visible: true, level: Math.max(4, level - 1), hp, maxHp: hp, name: "Ruin " + species[type].name, size: clamp(species[type].size, 95, 150), shown: 0.16, buried: 0,
            stalker: { phase: "lurk", t: random() * 3, side: k % 2 ? 1 : -1, age: 0, struck: false, bites: 0, pack: id } });
          made.push(item);
        }
      } else if (kind === "elder") {
        const item = entity(id, type, spot.x, spot.y, spot.angle, seed ^ state.challenges);
        Object.assign(item, { challenger: true, visible: true, ambush: kind, name: spec.name, level, size: spec.size, shown: 1 });
        made.push(item);
      } else {
        const item = makeChief({ id, x: spot.x, y: spot.y, angle: spot.angle, level, species: type, style: chiefStyleOf(species[type]), name: spec.name }, { challenger: true, ambush: kind, visible: true, shown: 1 });
        item.size = spec.size;
        item.hp = item.maxHp = Math.round(chiefHealth(level) * 1.4);
        made.push(item);
      }
      for (const item of made) {
        item.placeLevel = item.level;
        item.home = { x: item.x, y: item.y };
        guests.creatures.push(item);
        entities.set(item.id, item);
      }
      lurking = { id, kind, x: spot.x, y: spot.y, angle: spot.angle, members: made.map((item) => item.id), met: false, left: 0 };
      state.ambush = { id, kind, x: spot.x, y: spot.y, angle: spot.angle, awake: false };
      syncGuests();
      signal("notice", spec.line, { x: spot.x, y: spot.y, species: type, ambush: kind });
      return true;
    }
    function clearAmbush() {
      if (!lurking) return;
      const ids = new Set(lurking.members);
      guests.creatures = guests.creatures.filter((item) => !ids.has(item.id));
      lurking = null;
      state.ambush = null;
      ambushIn = AMBUSH_REST[0] + random() * (AMBUSH_REST[1] - AMBUSH_REST[0]);
      syncGuests();
    }
    function rousePack(id) {
      let woke = 0;
      for (const item of state.creatures) if (item.stalker?.pack === id && item.stalker.phase === "lurk") Object.assign(item.stalker, { phase: "circle", t: woke++ * 1.3 });
      if (!woke) return;
      if (state.ambush) state.ambush.awake = true;
      signal("notice", "They were waiting among the stones \u00b7 use the gun, or let your pal at them", { x: state.boat.x, y: state.boat.y, danger: true });
    }
    function maintainAmbush(dt) {
      const boat = state.boat;
      if (!lurking) {
        if (state.level < AMBUSH_FROM || state.wrecked > 0 || state.dockAt || Math.hypot(boat.x, boat.y) < AMBUSH_HOME || state.boss || state.foe || state.haul || state.reel) return;
        if ((ambushIn -= dt) > 0) return;
        if (setAmbush(AMBUSH_ORDER[ambushAt % AMBUSH_ORDER.length])) ambushAt++;
        else ambushIn = 20;
        return;
      }
      const alive = lurking.members.map((id) => entities.get(id)).filter((item) => item && !item.spent && guests.creatures.includes(item));
      const far = Math.hypot(boat.x - lurking.x, boat.y - lurking.y);
      if (!alive.length) {
        // Seen off: the set piece stays a little, then the water closes over it.
        lurking.left += dt;
        if (lurking.left > 25 || far > 900) clearAmbush();
        return;
      }
      if (far > AMBUSH_LOSE && !alive.some((item) => item.engaged)) return clearAmbush();
      if (lurking.kind === "pack") {
        const near = alive.filter((item) => item.stalker.phase !== "lurk").sort((a, b) => distance(a, boat) - distance(b, boat))[0];
        if (!near && far < PACK_WAKE && state.wrecked <= 0 && !(state.warded > state.time)) rousePack(lurking.id);
        if (near) {
          if (far > 900 || state.wrecked > 0) {
            for (const item of alive) Object.assign(item.stalker, { phase: "lurk", t: 0 });
            state.ambush.awake = false;
          } else if (!state.foe) state.foe = { id: near.id, name: near.name, species: near.species, level: near.level, hp: near.hp, maxHp: near.maxHp, kind: "stalker", threat: near.threat,
            part: 1, stagger: 0, attack: near.stalker.phase === "charge" ? "charge" : null, trial: null, x: near.x, y: near.y };
        }
      } else if (lurking.kind === "elder") {
        const item = alive[0];
        if (!lurking.met && distance(item, boat) < ELDER_REACH && state.wrecked <= 0) {
          lurking.met = true;
          state.warded = state.time + 180;
          const crowns = 60 + state.level * 12, amount = 2 + Math.floor(state.level / 10);
          state.credits += crowns;
          state.materials.pearl += amount;
          gainXp(40 + state.level * 8);
          state.ambush.awake = true;
          for (const other of state.creatures) if (other.stalker && other.stalker.pack === undefined) other.stalker.age = 999;
          signal("notice", "Old Antler lowers its head to you \u00b7 +" + crowns + " crowns \u00b7 +" + amount + " pearls \u00b7 nothing will hunt you for a while", { x: item.x, y: item.y, species: item.species, loot: true });
        }
        if (lurking.met && (lurking.left += dt) > 20) clearAmbush();
      } else if (state.ambush) state.ambush.awake = Boolean(alive[0].engaged);
    }

    const fighting = (item) => (item.chief ? Boolean(item.engaged) : Boolean(species[item.species].boss) && !item.asleep);
    function hazard(item, kind, shape, spec) {
      const made = { id: ++hazardId, kind, shape, x: item.x, y: item.y, radius: 0, angle: 0, length: 0, width: 0, spread: 0, warn: 1, t: 0, live: 0.25, harm: 0, from: item.id, species: item.species,
        name: item.chief ? item.name : undefined, born: state.time, as: BOSSES[item.species]?.names?.[kind], ...spec };
      state.hazards.push(made);
      return made;
    }
    function inHazard(h, x, y) {
      const dx = x - h.x, dy = y - h.y, off = Math.hypot(dx, dy);
      if (h.shape === "circle") return off <= h.radius;
      if (h.shape === "ring") return Math.abs(off - h.radius) <= h.width / 2;
      if (h.shape === "cone") {
        if (off > h.radius) return false;
        if (off < 1) return true;
        const aside = Math.atan2(dy, dx) - h.angle;
        return Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))) <= h.spread / 2;
      }
      const ax = Math.cos(h.angle), ay = Math.sin(h.angle), along = dx * ax + dy * ay;
      return along >= 0 && along <= h.length && Math.abs(dx * ay - dy * ax) <= h.width / 2;
    }
    // How far it can go from where it is along a bearing before it would leave its lair (never more than `most`).
    function roomAlong(item, angle, most) {
      const ox = item.x - item.baseX, oy = item.y - item.baseY, b = ox * Math.cos(angle) + oy * Math.sin(angle), c = ox * ox + oy * oy - BOSS_LUNGE * BOSS_LUNGE;
      const disc = b * b - c;
      if (disc <= 0 || (c > 0 && -b - Math.sqrt(disc) > 40)) return 0;
      return clamp(-b + Math.sqrt(disc), 0, most);
    }
    // It begins a move: the marks go down on the water at once and `attack` says what the body is doing.
    function startMove(item, name) {
      const plan = bossPlan(item), boat = state.boat, phase = item.stagePhase || 1;
      const specOf = (kind) => ({ ...MOVES[kind], ...plan.moves[kind], ...(phase >= 3 && plan.rage ? plan.rage[kind] : null) });
      let kind = plan.moves[name] ? name : plan.far, spec = specOf(kind);
      // A move made round the body is no use against a boat out of its reach: it makes the one that carries instead.
      if (!RANGED.has(kind) && !spec.closing && distance(item, boat) > spec.radius * 1.1) { kind = plan.far; spec = specOf(kind); }
      const warnOf = (base) => Math.max(WARN_LEAST, base * WARN_K[phase - 1] * (item.enraged ? RAGE_WARN : 1));
      let warn = warnOf(spec.warn);
      // Where it aims: at the boat, or (more and more often as the fight goes on) at where the boat will be when the
      // blow lands if it holds its course. So neither sitting still nor sailing round and round is safe: the mark
      // has to be read.
      // (It follows the curve the boat is sailing, not just its heading, so a boat going round it in a circle is led too.)
      const ahead = (secs) => {
        const speed = Math.hypot(boat.vx, boat.vy), spin = item.spin || 0;
        secs = Math.min(secs, LEAD_MOST / Math.max(1, speed));
        let x = boat.x, y = boat.y, heading = Math.atan2(boat.vy, boat.vx);
        for (let k = 0; k < 8; k++) {
          heading += spin * secs / 8;
          x += Math.cos(heading) * speed * secs / 8;
          y += Math.sin(heading) * speed * secs / 8;
        }
        return [x, y];
      };
      const [tx, ty] = chance(item) < LEAD_ODDS[phase - 1] ? ahead(warn) : [boat.x, boat.y];
      const dx = tx - item.x, dy = ty - item.y, range = Math.hypot(dx, dy) || 1, aim = Math.atan2(dy, dx);
      // A charge or a leap has to have room to run inside the lair. With none, it does the other thing it knows by now.
      let run = 0;
      if (kind === "charge" || spec.leap) {
        run = item.village ? Math.min(kind === "charge" ? spec.reach : spec.hop ?? 300, range + (kind === "charge" ? spec.over : 0)) : roomAlong(item, aim, kind === "charge" ? Math.min(spec.reach, range + spec.over) : Math.min(range, spec.hop ?? 300));
        if (run < (kind === "charge" ? 150 : 60)) {
          const known = plan.kinds.filter((other) => other !== kind && plan.combos[phase - 1].some((combo) => combo.includes(other)));
          kind = known.find((other) => RANGED.has(other) || plan.moves[other].closing) || known[0];
          spec = specOf(kind);
          warn = warnOf(spec.warn);
        }
      }
      // A share of a hull of its own level, and never less than three quarters of that share of the hull in front of
      // it; times what a boss's (or a chief's) blow weighs, the level rule, and a little more once it is enraged.
      // (No one blow takes more than six tenths of the hull: a small boat is punished, never ended outright.)
      const harm = Math.min(Math.ceil(boat.maxHull * 0.6), Math.max(1, Math.round(spec.harm * Math.max(kitAt(item.level).hull, boat.maxHull * 0.75) * (item.chief ? CHIEF_HARM : BOSS_HARM) * (item.lampKeeper && item.species === "wreckbearer" ? 0.65 : 1) *
        levelEdge(item.level || 1, state.level).harm * (item.enraged ? RAGE_HARM : 1))));
      const attack = { kind, t: 0, warn, live: spec.live ?? 0.3, x: tx, y: ty, after: 0.35 };
      if (kind === "slam") {
        if (spec.leap) {
          // The body goes with it: up at the end of the wind-up, down on the mark.
          const hop = run;
          attack.x = item.x + dx / range * hop;
          attack.y = item.y + dy / range * hop;
          attack.live = clamp(hop / 380, 0.3, 1.3);
          Object.assign(attack, { leap: true, fromX: item.x, fromY: item.y, fromZ: item.z || 0 });
        }
        hazard(item, kind, "circle", { x: attack.x, y: attack.y, radius: spec.radius, warn, live: attack.live, harm });
      } else if (kind === "sweep") {
        hazard(item, kind, "cone", { angle: aim, spread: spec.spread, radius: spec.radius, warn, live: attack.live, harm, follow: true });
      } else if (kind === "beam") {
        const length = Math.max(spec.length, range + 140);
        // A turning beam is lit well ahead of its aim, on the side the boat is sailing toward, walks back through the
        // aim and stops a little past it: the way out is back the way the beam is going, faster than it goes.
        const way = spec.sweep ? (Math.hypot(boat.vx, boat.vy) < 20 ? (chance(item) < 0.5 ? 1 : -1) : dx * boat.vy - dy * boat.vx >= 0 ? 1 : -1) : 0;
        hazard(item, kind, "line", { angle: aim + way * (spec.sweep || 0) * attack.live * 0.82, length, width: spec.width, warn, live: attack.live, harm, turn: -way * (spec.sweep || 0), follow: true });
      } else if (kind === "charge") {
        const length = run;
        attack.live = Math.max(0.3, length / 380);
        attack.x = item.x + Math.cos(aim) * length;
        attack.y = item.y + Math.sin(aim) * length;
        Object.assign(attack, { charge: true, angle: aim, length, side: Boolean(spec.side), fromX: item.x, fromY: item.y, fromZ: item.z || 0 });
        hazard(item, kind, "line", { angle: aim, length, width: spec.width, warn, live: attack.live, harm });
      } else if (kind === "rain") {
        // The first comes down on the boat; the rest land round it, one after another.
        const count = Math.min(9, spec.count + (phase >= 3 ? 1 : 0));
        for (let k = 0; k < count; k++) {
          let x = tx, y = ty;
          if (k) { const a = chance(item) * TAU, r = spec.radius * 1.7 + chance(item) * 150; x += Math.cos(a) * r + boat.vx * 0.4; y += Math.sin(a) * r + boat.vy * 0.4; }
          hazard(item, kind, "circle", { x, y, radius: spec.radius, warn: warn + k * spec.gap, live: spec.live, harm });
        }
        attack.live = spec.live + (count - 1) * spec.gap;
      } else if (kind === "ring") {
        if (spec.closing) hazard(item, kind, "ring", { x: tx, y: ty, radius: spec.radius, width: spec.width, warn, live: spec.live, harm, grow: -spec.radius / spec.live, most: spec.radius });
        else {
          attack.x = item.x;
          attack.y = item.y;
          hazard(item, kind, "ring", { radius: 50, width: spec.width, warn, live: spec.live, harm, grow: (spec.radius - 50) / spec.live, most: spec.radius });
        }
      } else if (kind === "whirl") {
        // Two marks: the wide water that turns and drags (no harm in it), and the core that grinds.
        attack.x = item.x;
        attack.y = item.y;
        hazard(item, kind, "circle", { radius: spec.radius, warn, live: spec.live, harm: 0, drag: spec.pull * (phase >= 3 ? 1.15 : 1), follow: true });
        hazard(item, kind, "circle", { radius: spec.core, warn: warn + 0.6, live: spec.live - 0.6, harm, follow: true, core: true });
      } else {
        // Spit: laid along the course the boat is on: where it will be, a little short of that, almost where it is now
        // and (in the last phase) beyond. Holding the course, or just stopping, is what gets it hit: the way out is aside.
        const count = Math.min(4, spec.count + (phase >= 3 ? 1 : 0));
        for (let k = 0; k < count; k++) {
          const land = warn + k * spec.gap, at = ahead(land * [1, 0.55, 0.12, 1.4][k]), a = chance(item) * TAU, r = k ? chance(item) * 24 : 0;
          hazard(item, kind, "circle", { x: at[0] + Math.cos(a) * r, y: at[1] + Math.sin(a) * r, radius: spec.radius, warn: land, live: spec.live, harm });
          if (!k) { attack.x = at[0]; attack.y = at[1]; }
        }
        attack.live = spec.live + (count - 1) * spec.gap;
      }
      item.attack = attack;
    }
    function bossFight(item, data, dt) {
      const plan = bossPlan(item), boat = state.boat, range = distance(item, boat);
      item.hurt = Math.max(0, (item.hurt || 0) - dt * 2.2);
      item.stagger = Math.max(0, (item.stagger || 0) - dt);
      // It watches how the boat is turning (radians a second, smoothed over about half a second).
      if (Math.hypot(boat.vx, boat.vy) > 30 && dt > 0) {
        const course = Math.atan2(boat.vy, boat.vx);
        if (item.course !== undefined) {
          const bend = Math.atan2(Math.sin(course - item.course), Math.cos(course - item.course)) / dt;
          item.spin = clamp((item.spin || 0) + (clamp(bend, -3, 3) - (item.spin || 0)) * (1 - Math.exp(-dt * 2.2)), -2, 2);
        }
        item.course = course;
      } else { item.course = undefined; item.spin = 0; }
      const attack = item.attack;
      if (attack) {
        attack.t += dt;
        const off = Math.hypot(attack.x - item.x, attack.y - item.y);
        if (attack.charge || attack.leap) {
          // The body waits out the warning where it is, facing down the mark, and travels only while the mark is lit.
          if (attack.t < attack.warn) turn(item, (attack.charge ? attack.angle : Math.atan2(attack.y - item.y, attack.x - item.x)) + (attack.side ? Math.PI / 2 : 0), dt, 6, 4);
          else {
            const k = clamp((attack.t - attack.warn) / attack.live, 0, 1);
            item.x = attack.fromX + (attack.x - attack.fromX) * k;
            item.y = attack.fromY + (attack.y - attack.fromY) * k;
            item.v = k < 1 ? 380 : 0;
            if (item.village) { item.z = (attack.fromZ || 0) * (1 - k) + (attack.leap ? Math.sin(Math.PI * k) * 90 : 0); item.hop = null; }
          }
        } else if (off > 1) turn(item, Math.atan2(attack.y - item.y, attack.x - item.x), dt, 5, 3.2);
        if (attack.t < attack.warn + attack.live + attack.after) return;
        // The move is over. After the last of a combo it is winded for a moment: that is when to shoot.
        item.attack = null;
        const phase = item.stagePhase || 1;
        if (!item.combo || item.step >= item.combo.length) {
          item.combo = null;
          // (Enraged, it gets its wind back sooner and rests half as long.)
          const winded = item.enraged ? RAGE_STAGGER : STAGGER;
          item.stagger = winded;
          item.moveAt = state.time + winded + COMBO_REST[phase - 1] * (item.enraged ? RAGE_REST : 1);
        } else item.moveAt = state.time + COMBO_GAP[phase - 1] * (item.enraged ? RAGE_GAP : 1);
        return;
      }
      if (item.stagger > 0) { item.v = 0; return; }
      // Between moves it closes to the distance it likes to fight at, but it does not leave its lair: past the tether
      // it comes back first, and at the tether it goes along it.
      const home = Math.hypot(item.x - item.baseX, item.y - item.baseY);
      if (item.village) { if (villageStep(item, dt)) return; }
      else if (home > BOSS_TETHER + 12) {
        // It backs straight home without turning its face from the boat.
        const step = Math.min(home - BOSS_TETHER, Math.max(70, plan.pace * 1.8) * dt);
        item.x += (item.baseX - item.x) / home * step;
        item.y += (item.baseY - item.y) / home * step;
        item.v = step / dt;
        turn(item, Math.atan2(boat.y - item.y, boat.x - item.x), dt, 2, 1.5);
      } else if (range > plan.keep) {
        steer(item, boat.x, boat.y, plan.pace * (range > 520 ? 1.8 : 1) * (item.enraged ? RAGE_PACE : 1), dt);
        const out = Math.hypot(item.x - item.baseX, item.y - item.baseY);
        if (out > BOSS_TETHER) { item.x = item.baseX + (item.x - item.baseX) / out * BOSS_TETHER; item.y = item.baseY + (item.y - item.baseY) / out * BOSS_TETHER; }
      } else { item.v = 0; turn(item, Math.atan2(boat.y - item.y, boat.x - item.x), dt, 2, 1.5); }
      if (state.time < (item.moveAt ?? 0) || state.wrecked > 0) return;
      if (!item.combo || item.step >= item.combo.length) {
        const list = plan.combos[(item.stagePhase || 1) - 1];
        let pick = Math.floor(chance(item) * list.length);
        if (list.length > 1 && pick === item.lastCombo) pick = (pick + 1) % list.length;
        item.lastCombo = pick;
        item.combo = list[pick];
        item.step = 0;
      }
      startMove(item, item.combo[item.step++]);
    }
    // ---- the frog king in Frog Village -----------------------------------------------------------------------
    // Nobody finds him by sailing about. Set three cups before the shrine and fill them, and he comes up out of
    // the canal; from then on the roofs are his.
    let perches = [];
    function setPerches(list) { perches = list || []; }
    const villageSpot = () => realmsOf(seed).find((z) => z.id === "frogs");
    const villageLord = () => guests.creatures.find((item) => item.village);
    // Between blows he springs from roof to roof, keeping one near enough to the boat to reach it. True while in the air.
    function villageStep(item, dt) {
      const boat = state.boat, hop = item.hop;
      if (hop) {
        hop.t += dt;
        const k = clamp(hop.t / hop.dur, 0, 1);
        item.x = hop.x0 + (hop.x1 - hop.x0) * k; item.y = hop.y0 + (hop.y1 - hop.y0) * k;
        item.z = hop.z0 + (hop.z1 - hop.z0) * k + Math.sin(Math.PI * k) * 70;
        item.heading = Math.atan2(hop.y1 - hop.y0, hop.x1 - hop.x0);
        item.v = 300;
        if (k >= 1) { item.hop = null; item.z = hop.z1; item.perched = state.time; item.v = 0; }
        return true;
      }
      item.v = 0;
      turn(item, Math.atan2(boat.y - item.y, boat.x - item.x), dt, 5, 4);
      const stale = !item.z || Math.hypot(boat.x - item.x, boat.y - item.y) > 330 || state.time - (item.perched || 0) > 7;
      if (!stale || !perches.length) return false;
      let best = null, score = Infinity;
      for (const roof of perches) {
        if (Math.hypot(roof.x - item.x, roof.y - item.y) < 60) continue;
        const s = Math.abs(Math.hypot(roof.x - boat.x, roof.y - boat.y) - 170) + chance(item) * 60;
        if (s < score) { score = s; best = roof; }
      }
      if (!best) return false;
      item.hop = { t: 0, dur: 0.8, x0: item.x, y0: item.y, z0: item.z || 0, x1: best.x, y1: best.y, z1: best.z };
      return true;
    }
    function summonLord() {
      const zone = villageSpot();
      if (!zone || villageLord() || state.boss || state.wrecked > 0) return false;
      // Fresh cups call them back, beaten before or not.
      delete state.slain["village/lilyking"];
      marks.delete("village/lilyking");
      const item = entity("village/lilyking", "lilyking", zone.x, zone.y + 165, Math.PI / 2, seed ^ 0x51a7);
      const level = clamp(state.level + 1, 6, 25), hp = bossHealth("lilyking", level);
      Object.assign(item, { level, placeLevel: level, hp, maxHp: hp, size: 66, village: true, visible: true, shown: 1, z: 0, baseX: zone.x, baseY: zone.y });
      guests.creatures.push(item);
      entities.set(item.id, item);
      syncGuests();
      provoke(item, true);
      item.moveAt = state.time + 3.5;   // time to come up, and to be looked at
      signal("notice", "The water boils. Something answers the cups.", { x: item.x, y: item.y });
      return true;
    }
    function maintainShrine() {
      const zone = villageSpot(), lord = villageLord();
      if (lord && (lord.asleep || lord.spent || lord.downed)) {   // he went back under, or he is beaten
        if (lord.asleep) { guests.creatures = guests.creatures.filter((other) => other !== lord); entities.delete(lord.id); syncGuests(); }
      }
      const near = Boolean(zone) && !villageLord() && !state.boss && state.wrecked <= 0 && Math.hypot(state.boat.x - zone.x, state.boat.y - zone.y) < 230;
      state.shrine = near ? { x: zone.x, y: zone.y, near: true } : null;
    }

    // Asleep again, or just woken: nothing of the last fight is left on it or on the water.
    function settle(item) {
      item.attack = null;
      item.combo = null;
      item.step = 0;
      item.stagger = 0;
      item.hurt = 0;
      item.stagePhase = 1;
      item.enraged = false;
      item.fight = null;
      state.hazards = state.hazards.filter((h) => h.from !== item.id);
    }
    function maintainHazards(dt) {
      if (!state.hazards.length) return;
      const boat = state.boat;
      for (const h of [...state.hazards]) {
        const owner = entities.get(h.from);
        if (h.gone || !owner || !owner.visible || owner.asleep || (owner.chief && !owner.engaged)) { h.gone = true; continue; }
        // (Not on the step it was made in, so its clock and the clock of the body's `attack` always read the same.)
        if (h.born !== state.time) h.t += dt;
        if (h.follow) { h.x = owner.x; h.y = owner.y; }
        if (h.t < h.warn) continue;
        if (!h.landed) {
          h.landed = true;
          signal("strike", "", { kind: h.kind, shape: h.shape, x: h.x, y: h.y, radius: h.radius, angle: h.angle, length: h.length, width: h.width, spread: h.spread, species: h.species, id: h.id });
        } else {
          if (h.turn) h.angle += h.turn * dt;
          if (h.grow) h.radius = clamp(h.radius + h.grow * dt, 0, h.most ?? Infinity);
        }
        if (h.t >= h.warn + h.live || h.struck || !(h.harm > 0) || state.wrecked > 0 || !inHazard(h, boat.x, boat.y)) continue;
        // One blow at a time: for a moment after one lands, the rest pass over.
        if (state.time < mercyUntil) continue;
        h.struck = true;
        mercyUntil = state.time + MERCY;
        // Once in a fight the companion puts itself in the way, and then keeps well back for a while.
        // How many blows a fight, and how surely, depends on what it has been told (`ORDERS`) and, for a tamed boss, on
        // what it is like (`petSkill`): one, the first, when it simply follows.
        const mate = state.escort[0], fight = owner.fight, rule = ORDERS[state.order], craft = petCraft();
        const guards = mate && fight && rule.guards ? rule.guards + (craft?.guards || 0) : 0;
        if (guards > (fight?.guards || 0) && state.time >= hangBackUntil && (rule.guardOdds >= 1 || random() < rule.guardOdds)) {
          fight.guards = (fight.guards || 0) + 1;
          fight.guarded = true;
          hangBackUntil = state.time + (craft?.hang || 10);
          // (It is not moved there: it breaks off whatever it was doing and comes in fast, and the renderer shows the rest.)
          mate.errand = { out: false, guard: true };
          signal("guard", (mate.pet ? mate.pet.name : species[mate.species].name) + " took the blow", { species: mate.species, pet: mate.pet?.id, x: boat.x, y: boat.y, kind: h.kind, from: h.species });
          continue;
        }
        damage(h.harm, owner, h.kind === "bolt" ? "Lightning struck the boat" : (h.name || the(species[h.species])) + " " + (BLOW_TEXT[h.blow] || BLOW_TEXT[h.kind] || "struck the hull"),
          h.blow || (h.mark ? "mark" : owner.chief ? "chief" : "boss"), h);
      }
      state.hazards = state.hazards.filter((h) => !h.gone && h.t < h.warn + h.live);
    }

    function lob(shot) {
      state.shots.push({ id: ++shotId, age: 0, ...shot });
    }

    const maintainShots = globalThis.HushProjectiles.create({
      state, entities, species, armById, distance, shootable, wound, wormStruck, scare, damage, signal
    });

    function giveTrophy(id) {
      state.trophies[id] = (state.trophies[id] || 0) + 1;
      return id;
    }
    // `how` is "assist" when the companion did it: that is counted apart and gets nothing from a stagger.
    // What the gun may hit: anything hostile, a boss that is awake, a chief that is neither beaten down nor shut in.
    function shootable(item, data) {
      return Boolean(data.hostile || data.npc || item.stalker || (data.boss && !item.asleep) || (item.chief && !item.downed && !item.sealed));
    }
    // Experience for something of a given level: a fifth, five or more levels under the player.
    const xpFor = (amount, level) => Math.round(amount * (state.level - level >= THREAT_UNDER ? XP_UNDER_SHARE : 1));
    // The first time each kind of thing is done pays double (kept with the voyage's other marks).
    function firstOf(kind) {
      if (marks.has("first:" + kind)) return 1;
      marks.add("first:" + kind);
      return FIRST_CLEAR;
    }
    function wound(item, data, amount, how, shot) {
      const big = Boolean(data.boss || item.chief), named = item.chief ? item.name : the(data);
      if (data.boss && item.asleep) return;
      if (data.npc) provokeBoater(item);
      if (armById[shot?.arm]?.secret) item.poison = { until: state.time + 6, next: item.poison?.next ?? state.time + 0.5, dps: kitAt(Math.max(10, state.level)).dps * 0.45 };
      if (item.stalker?.phase === "lurk") rousePack(item.stalker.pack);
      if (item.chief) {
        if (item.sealed || item.downed) return;
        // A shot is as good as a hook for rousing one.
        if (!item.engaged) wakeChief(item, "shot");
      }
      if (how !== "assist") {
        // Barnacled: armoured at the bow. A shot that meets it head on (inside sixty degrees of its heading) glances off.
        if (item.mark === "barnacled" && shot && -(shot.dx * Math.cos(item.angle) + shot.dy * Math.sin(item.angle)) > 0.5) {
          item.alert = item.provoked = true;
          return signal("hit", "", { x: item.x, y: item.y, species: item.species, blocked: true, mark: item.mark });
        }
        // The level rule, and half as much again on one winded after a combo or dazed by a trickster's dart.
        amount *= levelEdge(item.level || data.level || 1, state.level).gun;
        // Far above it, it cannot put up a fight: whatever is in your hands, a boss fourteen levels under falls to
        // five hits (more the closer it is: nine at thirteen under, twenty-nine at eight).
        const over = state.level - (item.level || data.level || 1);
        if (big && over >= 8) amount = Math.max(amount, item.maxHp / (5 + Math.max(0, 14 - over) * 4));
        const arm = armById[shot?.arm], element = arm?.element;
        if (arm?.cls === "bow") amount *= 0.95 + 0.25 * clamp((shot.gone / shot.range - 0.5) * 2, 0, 1);
        if (arm?.cls === "blaster") item.slowUntil = state.time + 3;
        if (arm?.cls === "knuckle") {
          item.x += shot.dx * 26; item.y += shot.dy * 26;
          state.boat.vx -= shot.dx * 85; state.boat.vy -= shot.dy * 85;
        }
        if (element && big && element === weaknessOf(item.species)) amount *= 1.6;
        if (big && (item.stagger > 0 || state.time < (item.dazed || 0))) amount *= STAGGER_HURT;
        // However poor the gun, hits that land keep the bar moving: a knocked-out pal must not leave a fight that
        // cannot be finished. Timed, so a fast or many-shot weapon gets no more of it than a slow one.
        if (big && shot && state.time >= (item.chipAt || 0)) {
          item.chipAt = state.time + CHIP_GAP;
          // (Thinner for one far above the boat: still moving, but not a way to beat it from the first water.)
          amount = Math.max(amount, item.maxHp / (CHIP_HITS * (1 + Math.max(0, -over - 5) / 5)));
        }
      }
      if (big) {
        item.hurt = 1;
        if (item.fight) { item.fight.dealt += Math.min(amount, item.hp); if (how === "assist") item.fight.assisted += Math.min(amount, item.hp); }
      }
      item.hp = Math.max(0, item.hp - amount);
      item.alert = item.provoked = true;
      item.hurtAt = state.time;
      // Brooding: struck, it spills a small one of its kind (two at most).
      if (item.mark === "brooding" && data.hostile && (item.brood || 0) < 2 && item.hp > 0) {
        item.brood = (item.brood || 0) + 1;
        const a = chance(item) * TAU, young = guest("b" + (++eventSeq), "raider", item.x + Math.cos(a) * 70, item.y + Math.sin(a) * 70, a);
        young.alert = true;
        flyColours(young, item.crewLook);
        young.hp = young.maxHp = Math.max(1, Math.round(young.maxHp * 0.5));
        young.size *= 0.7;
        guests.creatures.push(young);
        syncGuests();
        signal("brood", "", { x: young.x, y: young.y, species: "raider", from: item.id });
      }
      if (item.hp > 0) {
        if (big) {
          // Two thirds gone, then one third: it changes how it fights.
          const phase = item.hp <= item.maxHp * 0.33 ? 3 : item.hp <= item.maxHp * 0.66 ? 2 : 1;
          if (phase > (item.stagePhase || 1)) {
            item.stagePhase = phase;
            item.combo = null;
            signal("phase", phase === 2 ? named + " is hurt, and angrier for it" : named + " is fighting for its life", { species: item.species, phase, x: item.x, y: item.y, chief: Boolean(item.chief), id: item.id });
          }
          // At half health a boss turns: its second stage. Heavier blows, less warning, hardly a breath between.
          if (data.boss && !item.enraged && item.hp <= item.maxHp * RAGE_AT) {
            item.enraged = true;
            item.stagePhase = 3;
            item.combo = null;
            signal("enrage", named + " is ENRAGED", { species: item.species, id: item.id, x: item.x, y: item.y });
          }
        }
        return signal("hit", "", { x: item.x, y: item.y, species: item.species, stagger: Boolean(big && (item.stagger > 0 || state.time < (item.dazed || 0))), assist: how === "assist" });
      }
      if (data.npc) return fellBoater(item);
      // Killed is killed: an alpha pays out on the spot, and never swims off to recover.
      if (item.chief) { downChief(item); return landChief(item); }
      if (item.stalker) return fellStalker(item);
      mark(item);
      state.sunk++;
      if (species[item.species].hostile) { state.raiders++; questTick("sink"); }
      // The raiders that were after the trading junk: when the last is sunk the junk pays its debt.
      const rescue = state.event?.kind === "merchantInTrouble" && state.event.foes.includes(item.id) ? state.event : null;
      if (rescue && --rescue.left <= 0) {
        const crowns = 60 + state.level * 10;
        state.credits += crowns;
        state.materials.pearl += 1;
        state.favour++;
        endEvent("The Kettle & Shell is safe · +" + crowns + " crowns · +1 pearl · your next repair is free", { crowns, gained: [["pearl", 1]], favour: 1 });
      }
      // Experience: more the higher its level, a fifth for one far under the player, double the first time each kind goes down.
      const level = item.level || data.level || 1;
      gainXp(xpFor((data.boss ? 200 + 16 * level : PIRATES[item.species].xp * (1 + XP_PER_LEVEL * level)) * (item.mark ? MARK_XP : 1), level) * firstOf(data.boss ? "lair:" + item.species : item.species));
      if (data.boss) {
        state.inventory[item.species]++;
        state.seen[item.species] = state.known[item.species] = true;
        state.materials.pearl += 3;
        state.materials.plate += 4;
        state.shots = state.shots.filter((shot) => !shot.enemy);
        const fight = item.fight;
        settle(item);
        state.slain[item.id] = item.species;
        if (item.species === "lilyking") frogGift();
        // Three chests come up where it went down; the sea waits until one is opened (`interact("spoil", ...)`).
        // And, once, it may be talked round (`interact("tame")`): likelier the further the player is above it.
        // (One that was shut behind a gauntlet pays better: `top` is how many times as likely the best drop is.)
        if (spoils[item.species]) state.spoils = { boss: item.species, name: "Spoils of " + the(data), chests: 3, picked: null, item: null, x: item.x, y: item.y, top: item.trial ? TRIAL_TOP : 1 };
        const trophy = giveTrophy(item.species);
        if (fight) signal("fought", "", { species: item.species, seconds: Math.round((state.time - fight.began) * 10) / 10, dealt: Math.round(fight.dealt), assisted: Math.round(fight.assisted), guarded: fight.guarded });
        return signal("slain", the(data) + " sinks, and the water goes quiet · +3 pearls · +4 plates · a trophy", { x: item.x, y: item.y, species: item.species, trophy, size: item.size });
      }
      // What it carried goes into the water with it (`wreckage`): its purse (fatter the further out it sailed: 6% a
      // level over the weakest of its kind), its stores, a marked one's own drop, a trophy, and a base's flag and hoard.
      const hold = [];
      for (const [id, n] of Object.entries(data.loot)) hold.push(id === "credits" ? found.crowns(Math.round(n * (1 + (level - data.level) * 0.06))) : found.material(id, n));
      if (item.mark) {
        const [id, n] = MARKS[item.mark].drop;
        if (id === "crowns") { const crowns = state.time <= (item.gildUntil ?? Infinity) ? 150 + (item.level || 1) * 12 : 0; item.paid = { crowns }; if (crowns) hold.push(found.crowns(crowns)); }
        else { item.paid = { gained: [[id, n]] }; hold.push(found.material(id, n)); }
      }
      const prize = TROPHY_OF_WRECK[item.species];
      if (prize) hold.push(found.trophy(prize));
      const extra = rollItem(WRECK_ITEM[item.species] || 0);
      if (extra) hold.push(found.item(extra, 1));
      // The last ship of an announced fleet: the sea pays for the whole of it.
      const fleet = state.event?.kind === "fleet" && state.event.foes.includes(item.id) ? state.event : null;
      signal("sunk", (item.name || data.name) + " sunk \u00b7 its goods are in the water", { x: item.x, y: item.y, species: item.species, size: item.size, trophy: prize, level, mark: item.mark, crew: item.crew, wreckage: true });
      if (item.base && item.crewLook) hold.push(...breakCrew(item));
      scatter(item, hold);
      if (fleet && --fleet.left <= 0) {
        const crowns = 200 + state.level * 20;
        state.credits += crowns;
        state.materials.pearl += 3;
        endEvent("The fleet is broken · +" + crowns + " crowns · +3 pearls", { crowns, gained: [["pearl", 3]] });
      }
    }

    // A crew's base has gone down. The crew is finished for the voyage: what is left of it runs and is not dealt again,
    // no fleet forms in its sea, and the boat keeps its flag (`state.flags`) with a purse and the base's stores.
    function breakCrew(item) {
      const crew = item.crewLook, level = item.level || 1;
      marks.add("broken:" + crew.id);
      const crowns = 300 + level * 25, gained = [["salvage", 6], ["plate", 4]];
      for (const other of state.creatures) if (other.crew === crew.id && other !== item) { other.routed = true; other.alert = true; }
      const xp = gainXp(xpFor(120 + 10 * level, level) * firstOf("base"));
      signal("crew", crew.baseName + " is broken. " + crew.name + " will not sail this water again \u00b7 their hoard and their flag are in the water",
        { stage: "broken", id: crew.id, name: crew.name, crew, crowns, gained, xp, flag: true, wreckage: true, x: item.x, y: item.y });
      return [found.crowns(crowns), ...gained.map(([id, n]) => found.material(id, n)), found.flag(crew)];
    }
    // ---- what is found: one shape for everything ---------------------------------------------------------------------
    // Every find (a thing adrift, wreckage, a chest on a shore, a dig, a bird's parcel) is a list of
    // { id, n, kind ("crowns" | "material" | "item" | "curio" | "trophy" | "flag" | "spoil"), name }, sent with the
    // event as `loot`, and a `label` of at most LABEL_MOST characters ("+40 crowns, 2 plate").
    const found = {
      crowns: (n) => ({ id: "crowns", n, kind: "crowns", name: "crowns" }),
      material: (id, n) => ({ id, n, kind: "material", name: materials[id].name }),
      item: (id, n) => ({ id, n, kind: "item", name: itemById[id].name }),
      curio: (id) => ({ id, n: 1, kind: "curio", name: curios[id].name }),
      trophy: (id) => ({ id, n: 1, kind: "trophy", name: "trophy" }),
      flag: (crew) => ({ id: crew.id, n: 1, kind: "flag", name: crew.name, flag: { id: crew.id, name: crew.name, colors: [...crew.colors], emblem: crew.emblem, pattern: crew.pattern } }),
    };
    // (What was already handed over, as that list: for the finds that pay at once.)
    function lootList({ crowns = 0, gained = [], item = null, bait = null, curio = null }) {
      const list = [];
      if (crowns > 0) list.push(found.crowns(crowns));
      for (const [id, n] of gained) list.push(found.material(id, n));
      if (bait) list.push(found.item(bait[0], bait[1]));
      if (item) list.push(found.item(item[0], item[1]));
      if (curio) list.push(found.curio(curio));
      return list;
    }
    const lootPlain = (list) => list.map((one) => ({ id: one.id, n: one.n, kind: one.kind, name: one.name }));
    function lootLabel(list) {
      // (What matters most is said first: a flag, a trophy, a curio, then the purse, things to use, stores.)
      const rank = { flag: 0, trophy: 1, curio: 2, spoil: 3, crowns: 4, item: 5, material: 6 };
      const words = [...list].sort((p, q) => rank[p.kind] - rank[q.kind]).map((one) => (one.kind === "crowns" ? "+" + one.n + " crowns" : one.kind === "trophy" ? "a trophy" : one.kind === "flag" ? "their flag" : one.kind === "material" ? one.n + " " + one.name.toLowerCase() :
        (one.n > 1 ? one.n + " " : "") + one.name));
      if (!words.length) return "Nothing";
      let text = words[0].length > LABEL_MOST ? words[0].slice(0, LABEL_MOST - 1) + "\u2026" : words[0], n = 1;
      for (; n < words.length && text.length + 2 + words[n].length <= LABEL_MOST - (n < words.length - 1 ? 3 : 0); n++) text += ", " + words[n];
      return n < words.length && text.length + 3 <= LABEL_MOST ? text + " +" + (words.length - n) : text;
    }
    // Hand a find over. Returns what was really taken (a thing there is no room for is left behind).
    function takeLoot(list) {
      const got = [];
      for (const one of list) {
        if (!(one.n > 0)) continue;
        if (one.kind === "crowns") state.credits += one.n;
        else if (one.kind === "material") state.materials[one.id] += one.n;
        else if (one.kind === "item") { const took = giveItem(one.id, one.n); if (!took) continue; if (took !== one.n) { got.push({ ...one, n: took }); continue; } }
        else if (one.kind === "curio") { if (state.curios[one.id]) continue; state.curios[one.id] = true; }
        else if (one.kind === "trophy") giveTrophy(one.id);
        else if (one.kind === "flag") { if (state.flags.some((flag) => flag.id === one.id)) continue; state.flags.push({ ...one.flag, colors: [...one.flag.colors] }); }
        got.push(one);
      }
      return got;
    }
    // Something to use that might be in a find: an id, or null. (Nothing is handed over here.)
    function rollItem(odds) {
      if (random() >= odds) return null;
      const pool = ITEM_LIST.filter((row) => row.kind !== "bait" && row.level <= state.level + 3);
      return pool[Math.floor(random() * pool.length)].id;
    }
    // A ship's goods, scattered on the water where it sank: `state.flotsam` entries { id, kind ("wreck" | "crate" |
    // "barrel" | "chest"), x, y, angle, phase, wreck: true, from (species), crew, name, loot, label, vx, vy, left, life }.
    function scatter(item, hold) {
      const [least, most] = WRECK_PIECES[item.species] || WRECK_PIECES.raider, count = least + Math.floor(random() * (most - least + 1)), chest = Boolean(WRECK_CHEST[item.species]);
      const pieces = Array.from({ length: count }, () => []);
      const put = (n, one) => { const had = pieces[n].find((other) => other.id === one.id && other.kind === one.kind); if (had) had.n += one.n; else pieces[n].push({ ...one }); };
      for (const one of hold) {
        if (one.kind === "crowns") {
          // The purse is split among all the pieces, the chest (the first) taking the biggest share.
          const weights = pieces.map((_, n) => (chest && n === 0 ? 2.5 : 0.6 + random() * 0.8)), total = weights.reduce((sum, w) => sum + w, 0);
          let left = one.n;
          for (let n = count - 1; n >= 0; n--) { const share = n === 0 ? left : Math.min(left, Math.round(one.n * weights[n] / total)); left -= share; if (share > 0) put(n, found.crowns(share)); }
        } else if (one.kind === "material") for (let k = 0; k < one.n; k++) put(Math.floor(random() * count), { ...one, n: 1 });
        // (A trophy, a flag, something to use: in the chest if there is one, else in the first piece.)
        else put(0, one);
      }
      const filled = pieces.filter((loot) => loot.length), ids = [];
      const island = state.islands.find((one) => Math.hypot(one.x - item.x, one.y - item.y) < islandR(one) + 40);
      filled.forEach((loot, n) => {
        const a = random() * TAU, d = WRECK_NEAR + random() * (WRECK_FAR - WRECK_NEAR), speed = WRECK_DRIFT[0] + random() * (WRECK_DRIFT[1] - WRECK_DRIFT[0]);
        let x = item.x + Math.cos(a) * d, y = item.y + Math.sin(a) * d;
        // (A fort stands on rock: its goods come down in the water at the shore.)
        if (island) { const off = Math.hypot(x - island.x, y - island.y) || 1, need = islandR(island) + 34; if (off < need) { x = island.x + (x - island.x) / off * need; y = island.y + (y - island.y) / off * need; } }
        const keeps = loot.some((one) => one.kind === "trophy" || one.kind === "flag");
        const kind = chest && loot === pieces[0] ? "chest" : n === filled.length - 1 && !keeps ? "wreck" : loot.some((one) => one.kind === "material") ? "crate" : loot.some((one) => one.kind === "crowns") ? "barrel" : "wreck";
        const piece = { id: "f" + flotsamId++, kind, x, y, angle: random() * TAU, phase: random() * TAU, wreck: true, from: item.species, crew: item.crew || null, name: item.name || species[item.species].name, loot, label: lootLabel(loot),
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, left: WRECK_SECONDS, life: WRECK_SECONDS, keeps };
        state.flotsam.push(piece);
        ids.push(piece.id);
      });
      signal("wreckage", "", { x: item.x, y: item.y, from: item.species, crew: item.crew || null, name: item.name || species[item.species].name, count: ids.length, ids });
      return ids.length;
    }
    // What a marked thing leaves when it is sunk or landed: its mark's own drop. A gilded one pays in crowns, and only
    // if it was stopped inside thirty seconds of first being seen. Returns the words for the message.
    function markDrop(item) {
      const row = MARKS[item.mark], [id, n] = row.drop;
      if (id === "crowns") {
        const crowns = state.time <= (item.gildUntil ?? Infinity) ? 150 + (item.level || 1) * 12 : 0;
        state.credits += crowns;
        item.paid = { crowns };
        return crowns ? "+" + crowns + " crowns of gilt" : "the gilt had worn off";
      }
      state.materials[id] += n;
      item.paid = { gained: [[id, n]] };
      return "+" + n + " " + materials[id].name.toLowerCase();
    }

    // ---- chiefs ----------------------------------------------------------------------------------------------------
    // Roused: by the boat coming close, by a hook, or by a shot. From then on it fights where it was found.
    function wakeChief(item, how) {
      if (item.engaged || item.downed || item.sealed) return false;
      item.engaged = true;
      item.baseX = item.x;
      item.baseY = item.y;
      item.hp = item.maxHp;
      settle(item);
      item.watch = 0;
      item.moveAt = state.time + 1.8;
      item.fight = { began: state.time, dealt: 0, assisted: 0, guarded: false, guards: 0, assistAt: state.time + 3 };
      item.shown = Math.max(item.shown, 0.6);
      state.seen[item.species] = true;
      signal("chief", how === "hook" ? "The hook has found " + item.name + ", and it is not pleased." : item.name + " turns on the boat.",
        { stage: "wake", id: item.id, name: item.name, species: item.species, level: item.level, how, trial: item.trial || null, x: item.x, y: item.y });
      return true;
    }
    // Beaten down: it floats, spent, and one hook or harpoon will land it. A stage of a gauntlet is cleared here.
    function downChief(item) {
      const fight = item.fight;
      settle(item);
      item.hp = 0;
      item.engaged = false;
      item.downed = true;
      item.downUntil = state.time + CHIEF_DOWN;
      item.v = 0;
      if (state.foe?.id === item.id) state.foe = null;
      const xp = marks.has(item.id + "/xp") ? 0 : gainXp(xpFor(60 + 7 * item.level, item.level) * firstOf("chief"));
      marks.add(item.id + "/xp");
      if (fight) signal("fought", "", { species: item.species, chief: true, seconds: Math.round((state.time - fight.began) * 10) / 10, dealt: Math.round(fight.dealt), assisted: Math.round(fight.assisted), guarded: fight.guarded });
      signal("chief", item.name + " is beaten. Hook it before it gets its wind back.", { stage: "down", id: item.id, name: item.name, species: item.species, level: item.level, xp, trial: item.trial || null, x: item.x, y: item.y });
      if (item.trial && !stageDone(item.trial, item.stage)) {
        marks.add("trial:" + item.trial + "/" + item.stage);
        const way = state.landmarks.find((mark) => mark.id === item.trial), done = item.stage === TRIAL_STAGES - 1;
        // The land answers: an island comes up beside where it lay.
        const at = way?.stages?.[item.stage];
        if (at) {
          const isle = { ...trialIsle(item.trial, { x: at.x, y: at.y, angle: way.angle + Math.PI }, item.stage), rose: state.time };
          const key = Math.floor(isle.x / CHUNK) + "," + Math.floor(isle.y / CHUNK);
          chunks.get(key)?.islands.push(isle);
          state.islands.push(isle);
          signal("rise", "", { x: isle.x, y: isle.y, size: isle.size });
        }
        if (way) { way.stages[item.stage].cleared = true; way.cleared = way.stages.every((stage) => stage.cleared); }
        if (done) gainXp(xpFor(120 + 10 * item.level, item.level) * firstOf("trial"));
        signal("trial", done ? "Land has risen. The last one is coming up." : "Land has risen. The next guardian has heard it.",
          { id: item.trial, name: way?.name || "", stage: item.stage + 1, of: TRIAL_STAGES + 1, done, x: item.x, y: item.y });
      }
    }
    // The hook (or the harpoon) in one that is beaten down: a trophy, a purse, its parts three times over.
    function landChief(target) {
      const data = species[target.species];
      mark(target);
      state.line = state.reel = null;
      state.catches++;
      questTick("catch", target.species);
      state.inventory[target.species]++;
      state.seen[target.species] = state.known[target.species] = true;
      const first = !state.caught[target.species];
      state.caught[target.species] = (state.caught[target.species] || 0) + 1;
      const gained = [];
      if (data.material) { const amount = data.amount * 3; state.materials[data.material] += amount; gained.push([data.material, amount]); }
      const crowns = 40 + target.level * 12;
      state.credits += crowns;
      const trophy = giveTrophy(target.species);
      if (state.wager) state.wager.mine++;
      const xp = gainXp(xpFor(30 + 3 * target.level, target.level) + (first ? 20 : 0));
      signal("catch", target.name + " landed · +" + crowns + " crowns · a trophy", { x: target.x, y: target.y, species: target.species, quality: 1, first, shiny: false, gained, crowns,
        total: state.caught[target.species], xp, level: target.level, strain: 0, age: "alpha", size: target.size, big: true, trophy, chief: true, name: target.name });
      return true;
    }
    // A hook or a harpoon in a chief: it lands one that is beaten down, rouses one that is not, and does nothing to
    // one in the middle of a fight or shut in by a gauntlet.
    function hookChief(target) {
      if (target.sealed) return refuse("It will not rise to anything yet. What guards the way before it still stands.", { x: target.x, y: target.y, sealed: true });
      if (target.downed) return landChief(target);
      if (target.engaged) return refuse("It will not come to a hook until it is beaten down. Press 3 for the gun.", { x: target.x, y: target.y });
      return wakeChief(target, "hook");
    }

    // ---- named variants among the animals ------------------------------------------------------------------------
    // Every eight to twelve minutes one ordinary grown animal, out of sight ahead of the boat, is given a mark.
    let variantAt = state.time + MARK_EVERY[0] * (0.4 + 0.6 * hash(5, 9, seed ^ (state.time | 0)));
    function maintainVariants() {
      if (state.time < variantAt) return;
      variantAt = state.time + 20;
      const boat = state.boat;
      if (state.wrecked > 0 || state.boss || state.foe || state.level < 3 || Math.hypot(boat.x, boat.y) < 1200) return;
      const heading = Math.atan2(boat.vy, boat.vx), moving = Math.hypot(boat.vx, boat.vy) > 30;
      let pick = null, best = Infinity;
      for (const list of [state.creatures, state.schools]) for (const item of list) {
        if (item.mark && item.visible && distance(item, boat) < 1400) return;
        const data = species[item.species];
        if (!item.visible || item.spent || !data.role || data.rare || data.legend || item.chief || item.age === "baby" || item.leader || item.size < 36) continue;
        if (state.level - (item.level || 1) >= THREAT_UNDER) continue;
        const off = distance(item, boat);
        if (off < 520 || off > 1100) continue;
        const score = off - (moving ? Math.cos(Math.atan2(item.y - boat.y, item.x - boat.x) - heading) * 400 : 0);
        if (score < best) { best = score; pick = item; }
      }
      if (!pick) return;
      const keys = MARK_KEYS.filter((key) => key !== "lanternlit" || !pick.bottom);
      brand(pick, keys[Math.floor(random() * keys.length)]);
      variantAt = state.time + MARK_EVERY[0] + random() * (MARK_EVERY[1] - MARK_EVERY[0]);
    }
    // A marked animal, every step: it is announced when first seen, a gilded one runs and is gone in thirty seconds,
    // a stormfed or tidebound one works its trick on a boat that is close or has it on the line.
    function markLife(item, dt) {
      const boat = state.boat, range = distance(item, boat), row = MARKS[item.mark], held = state.line?.targetId === item.id;
      if (item.shown > 0.4 && range < 430 && !item.met) {
        item.met = true;
        if (item.mark === "gilded") item.gildUntil = state.time + 30;
        signal("variant", item.name + ". " + row.text, { id: item.id, mark: item.mark, name: item.name, species: item.species, level: item.level, seconds: item.mark === "gilded" ? 30 : 0, x: item.x, y: item.y });
      }
      if (item.mark === "gilded" && item.met && !held) {
        if (state.time > item.gildUntil) { item.leaving = true; if (item.shown < 0.05) mark(item); }
        else if (range < 320) scare(item, 2);
      }
      if ((item.mark === "stormfed" || item.mark === "tidebound") && item.shown > 0.4 && (range < 300 || held)) markTrick(item, dt);
      item.glow = item.mark === "lanternlit" && item.shown > 0.6;
    }
    // A barnacled animal is armoured at the head: a hook thrown from in front of it (inside sixty degrees of its
    // heading) mostly glances off.
    const bowOn = (target) => target.mark === "barnacled" && Math.cos(Math.atan2(state.boat.y - target.y, state.boat.x - target.x) - target.angle) > 0.5;
    // Brooding: the first hook in it spills three of its young, up and easy to take.
    function spill(target) {
      if (target.mark !== "brooding" || target.brood) return;
      target.brood = 1;
      const tag = "b" + (++eventSeq);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + target.phase, young = guest(tag + "." + k, target.species, target.x + Math.cos(a) * 46, target.y + Math.sin(a) * 46, a, { age: "baby" });
        young.showing = 1;
        young.shown = 0.6;
        (PREY.has(species[target.species].role) ? guests.schools : guests.creatures).push(young);
      }
      syncGuests();
      signal("brood", "", { x: target.x, y: target.y, species: target.species, from: target.id, count: 3 });
    }

    // ---- wanderers ---------------------------------------------------------------------------------------------------
    // What the one in hail is offering (`state.hail`): { id, npc, name, text, cost, gives, can }. `cost` is { crowns },
    // { crowns, plate } or { fish, n }; `gives` says what comes back; `can` is whether the boat has the price just now.
    const npcRoll = (item, salt) => hash(Math.round(item.baseX) + salt * 13, Math.round(item.baseY) - salt * 7, seed ^ 44771);
    const DIG_WORDS = { wreck: "A sunken wreck", cache: "A buried cache", relic: "A drowned relic" };
    // The nearest thing worth marking that the chart does not have yet: a lair, a gauntlet, a chief, something on the bed.
    function chartFor(item) {
      const near = atlas.around(item.x, item.y, 4600), have = new Set(state.marks.map((pin) => pin.id)), options = [];
      for (const lair of near.lairs) if (LAIR_HOLDS.has(lair.boss) && !state.slain[lair.bossId] && !have.has(lair.id)) options.push({ id: lair.id, kind: "lair", x: lair.x, y: lair.y, name: species[lair.boss].name });
      for (const trial of near.trials) if (![0, 1].every((n) => stageDone(trial.id, n)) && !have.has(trial.id)) options.push({ id: trial.id, kind: "trial", x: trial.stages[0].x, y: trial.stages[0].y, name: trial.name });
      for (const chief of near.chiefs) if (!marks.has(chief.id) && !have.has(chief.id)) options.push({ id: chief.id, kind: "chief", x: chief.x, y: chief.y, name: chief.name });
      // (Something on the bed only when there is nothing bigger left to mark.)
      if (!options.length) for (const dig of state.digs) if (!dig.done && !dig.found && !dig.ghost && !have.has(dig.id)) options.push({ id: dig.id, kind: "dig", x: dig.x, y: dig.y, name: DIG_WORDS[dig.kind] || "Something on the sea floor" });
      let best = null, nearest = Infinity;
      for (const option of options) { const off = distance(option, state.boat); if (off < nearest) { best = option; nearest = off; } }
      return best;
    }
    // The fish a shrine ferry asks for: something plain that lives where it is moored.
    function askOf(item) {
      if (item.ask) return item.ask;
      const local = ecologyOf(biomeAt(item.baseX, item.baseY), item.baseX, item.baseY).species.filter((entry) => PREY.has(entry.role) && !species[entry.id].rare && !species[entry.id].legend);
      return (item.ask = local.length ? local[Math.min(local.length - 1, Math.floor(npcRoll(item, 3 + (item.asks || 0)) * local.length))].id : "reeffry");
    }
    function offerOf(item) {
      const kind = item.npc, level = state.level, base = { id: item.id, npc: kind, name: item.name, text: NPCS[kind].text, cost: {}, gives: {}, can: true };
      if (kind === "angler") {
        const stake = 20 + level * 8;
        return { ...base, cost: { crowns: stake }, gives: { crowns: stake * 2, glimmer: 1 }, can: state.credits >= stake };
      }
      if (kind === "mapmaker" || kind === "ferryman") {
        const gear = unowned(state, kind), price = 420 + level * 30;
        if (!gear) return { ...base, text: "Everything of mine is already yours. Come by for the company.", can: false };
        return { ...base, text: gear.name + ". " + gear.text + " Nobody else sells it.", cost: { crowns: price }, gives: { gear: gear.id, name: gear.name }, can: state.credits >= price };
      }
      if (kind === "mapmaker") {
        const place = chartFor(item), price = Math.round((40 + level * 6) * Math.pow(1.5, item.sold || 0));
        return { ...base, text: place ? base.text : "I have nothing drawn that you have not already seen.", cost: { crowns: price }, gives: place ? { mark: place.kind, name: place.name } : {},
          can: Boolean(place) && state.credits >= price, place };
      }
      if (kind === "ferryman") {
        const fish = askOf(item), key = BLESSING_KEYS[Math.min(BLESSING_KEYS.length - 1, Math.floor(npcRoll(item, 11 + (item.asks || 0)) * BLESSING_KEYS.length))];
        return { ...base, text: "The shrine asks for a " + species[fish].name + ". Bring one, and the water will know you for a while.", cost: { fish, n: 1 },
          gives: { blessing: key, name: BLESSINGS[key].name, text: BLESSINGS[key].text, seconds: BLESSING_SECONDS }, can: state.inventory[fish] > 0 };
      }
      if (kind === "tinker") {
        const rod=shopRods.find(r=>r.merchant&&state.level>=r.level&&!state.rodCase.includes(r.id));
        if(rod)return {...base,text:rod.name+" · "+rod.text+" Equip it at a dock.",cost:{crowns:rod.price},gives:{rod:rod.id,name:rod.name},can:state.credits>=rod.price};
        // With something of a boss's fitted to the gun, it offers to make it into something else. Otherwise, bait.
        if (state.gunMods.length && !item.tuned && Object.keys(gunModById).length > state.gunMods.length) {
          const crowns = 120 + level * 8;
          return { ...base, text: "That fitting on your gun. I could make it into something else. No telling what.", cost: { crowns, plate: 3 }, gives: { mod: true },
            can: state.credits >= crowns && state.materials.plate >= 3, retune: true };
        }
        const crowns = 30 + level * 2;
        return { ...base, text: "Bait. Fresh this week, or last. Six worms, four shrimp, three glow-grubs.", cost: { crowns }, gives: { bait: { worm: 6, shrimp: 4, glow: 3 } }, can: state.credits >= crowns };
      }
      return { ...base, gives: { crowns: 80 + level * 8, pearl: 1 }, can: !state.passenger };
    }
    function endWager(won, text, draw = false) {
      const bet = state.wager;
      if (!bet) return;
      state.wager = null;
      marks.add("npc:" + bet.id);
      if (draw) state.credits += bet.stake;
      else if (won) { state.credits += bet.stake * 2; state.materials.glimmer += 1; }
      signal("npc", text, { npc: "angler", name: bet.name, text, ok: won, id: bet.id, stage: draw ? "draw" : won ? "won" : "lost", mine: bet.mine, theirs: bet.theirs,
        crowns: draw ? bet.stake : won ? bet.stake * 2 : 0, gained: won && !draw ? [["glimmer", 1]] : [], x: state.boat.x, y: state.boat.y });
    }
    // `interact("hail")` takes what the one in hail offers; `interact("hail", "no")` waves it off until the boat has
    // gone and come back.
    function hail(answer) {
      const offer = state.hail, item = offer && entities.get(offer.id);
      if (!offer || !item) return false;
      const say = (ok, text, extra) => signal("npc", text, { npc: offer.npc, name: offer.name, text, ok, id: offer.id, x: item.x, y: item.y, ...extra });
      if (answer === "no") {
        item.waved = true;
        state.hail = null;
        say(false, "Another time, then.", { stage: "declined" });
        return true;
      }
      if (!offer.can) {
        say(false, offer.cost.fish ? "Bring a " + species[offer.cost.fish].name + " and ask again." : offer.npc === "castaway" ? "There is no room: someone is aboard already." :
          offer.npc === "mapmaker" && !offer.place ? offer.text : "You have not the price of it.", { stage: "refused" });
        return false;
      }
      if (offer.gives.gear) {
        item.waved = true;
        state.credits -= offer.cost.crowns;
        state.relics.push(offer.gives.gear);
        say(true, offer.gives.name + " is yours. Put it on at a dock.", { stage: "sold" });
      } else if (offer.npc === "angler") {
        const stake = offer.cost.crowns;
        state.credits -= stake;
        state.wager = { id: item.id, name: item.name, need: WAGER_NEED, mine: 0, theirs: 0, left: WAGER_SECONDS, stake, nextAt: state.time + 14 + random() * 14 };
        say(true, "Lines in. First to three.", { stage: "start", stake, seconds: WAGER_SECONDS });
      } else if (offer.npc === "mapmaker") {
        state.credits -= offer.cost.crowns;
        const place = offer.place;
        state.marks.push({ id: place.id, kind: place.kind, x: place.x, y: place.y, name: place.name });
        if (state.marks.length > 12) state.marks.shift();
        if (place.kind === "dig") { charted.add(place.id); const dig = state.digs.find((one) => one.id === place.id); if (dig) dig.marked = dig.found = true; }
        item.sold = (item.sold || 0) + 1;
        say(true, place.name + " is on your chart.", { stage: "sold", mark: { ...place } });
      } else if (offer.npc === "ferryman") {
        state.inventory[offer.cost.fish]--;
        const key = offer.gives.blessing;
        state.blessing = { key, name: BLESSINGS[key].name, text: BLESSINGS[key].text, until: state.time + BLESSING_SECONDS, left: BLESSING_SECONDS };
        item.asks = (item.asks || 0) + 1;
        item.ask = null;
        item.waved = true;
        // (And a charm from the shrine's own shelf, if there is room for one.)
        say(true, BLESSINGS[key].name + ". " + BLESSINGS[key].text, { stage: "blessed", blessing: key, seconds: BLESSING_SECONDS, items: !item.warded && (item.warded = true) && giveItem("ward", 1) ? [["ward", 1]] : [] });
      } else if (offer.npc === "tinker") {
        item.waved = true;
        state.credits -= offer.cost.crowns;
        if(offer.gives.rod){
          state.rodCase.push(offer.gives.rod);
          say(true,offer.gives.name+" added to your rod case.",{stage:"sold"});
        }else if (offer.retune) {
          state.materials.plate -= offer.cost.plate;
          const out = state.gunMods[Math.floor(random() * state.gunMods.length)], pool = Object.keys(gunModById).filter((id) => !state.gunMods.includes(id));
          const into = pool[Math.floor(random() * pool.length)];
          state.gunMods[state.gunMods.indexOf(out)] = into;
          state.hardware[state.hardware.indexOf(out)]=into;
          if(state.installed[parts[out].slot]===out)delete state.installed[parts[out].slot];
          item.tuned = true;
          say(true, gunModById[out].name + " is now " + gunModById[into].name + ".", { stage: "retuned", from: out, to: into });
        } else {
          for (const [bait, n] of Object.entries(offer.gives.bait)) state.bait[bait] += n;
          // (The tinker throws in something of its own making.)
          const extra = state.level >= 5 ? "powder" : "tea";
          say(true, "Mind the hooks.", { stage: "sold", bait: { ...offer.gives.bait }, items: giveItem(extra, 1) ? [[extra, 1]] : [] });
        }
      } else {
        state.passenger = { id: item.id, name: item.name, x: item.x, y: item.y, crowns: offer.gives.crowns };
        mark(item);
        say(true, "Any port. Any port at all.", { stage: "aboard" });
      }
      state.hail = null;
      hailIn = 0;
      return true;
    }
    // Shoot at a boater and the trading is over: level 35, hard-hitting, until you get well away.
    const BOATER_LEVEL = 35, BOATER_FLEE = 900, TYRANT_REACH = 90;
    function provokeBoater(item) {
      if (item.enemy) return;
      item.enemy = item.alert = true;
      item.level = item.placeLevel = BOATER_LEVEL;
      item.hp = item.maxHp = pirateHealth("corsair", BOATER_LEVEL) * 2;
      item.attackAt = state.time + 0.8;
      item.threat = threatOf(BOATER_LEVEL, state.level);
      if (state.hail?.id === item.id) state.hail = null;
      if (state.wager?.id === item.id) state.wager = null;
      signal("npc", item.name + " turns on you. Run, or finish it.", { npc: item.npc, name: item.name, ok: false, id: item.id, x: item.x, y: item.y, stage: "fight" });
    }
    function boaterFight(item, dt) {
      const boat = state.boat, dx = boat.x - item.x, dy = boat.y - item.y, range = Math.hypot(dx, dy);
      if (range > BOATER_FLEE || state.wrecked > 0) {
        item.enemy = item.alert = false;
        item.hp = item.maxHp = undefined;
        item.waved = true;
        signal("npc", item.name + " lets you go.", { npc: item.npc, name: item.name, ok: true, id: item.id, x: item.x, y: item.y, stage: "lost" });
        return;
      }
      const side = range > 280 ? 0 : 1.5;
      const a = Math.atan2(dy, dx) + side;
      // (It keeps to its own water, so it is never left behind when that stretch of sea is put away.)
      if (Math.hypot(item.x - item.baseX, item.y - item.baseY) > 420) steer(item, item.baseX, item.baseY, 95, dt);
      else steer(item, item.x + Math.cos(a) * 200, item.y + Math.sin(a) * 200, 95, dt);
      if (state.time < item.attackAt || range > 620) return;
      item.attackAt = state.time + 1.7;
      const flight = 0.8 + range / 700, harm = Math.round(state.boat.maxHull * 0.11);
      for (let k = -1; k <= 1; k++) lob({ kind: "shell", fromX: item.x, fromY: item.y, x: boat.x + boat.vx * flight * 0.7 + k * 58, y: boat.y + boat.vy * flight * 0.7 + k * 30,
        t: 0, life: flight + Math.abs(k) * 0.12, radius: 40, damage: harm, enemy: true, species: item.species });
      signal("volley", "", { x: item.x, y: item.y, species: item.species });
    }
    // Sink one and you are the tyrant: a chest nobody was meant to find is marked on your chart.
    function fellBoater(item) {
      mark(item);
      state.sunk++;
      state.tyrant++;
      let spot = null;
      for (let tries = 0; tries < 12 && !spot; tries++) {
        const a = random() * TAU, far = 450 + random() * 350, x = item.x + Math.cos(a) * far, y = item.y + Math.sin(a) * far;
        if (!solidAt(x, y, 40) && !state.islands.some((isle) => distance(isle, { x, y }) < isle.size * 0.6 + 40)) spot = { x, y };
      }
      spot = spot || { x: item.x, y: item.y };
      const chest = { id: "tyrant" + state.tyrant, x: Math.round(spot.x), y: Math.round(spot.y) };
      state.tyrantChests.push(chest);
      state.marks.push({ id: chest.id, kind: "tyrant", x: chest.x, y: chest.y, name: "Hidden chest" });
      if (state.marks.length > 12) state.marks.shift();
      signal("npc", "Tyrant bonus. A hidden chest is marked on your chart.", { npc: item.npc, name: item.name, ok: true, id: item.id, x: item.x, y: item.y, stage: "tyrant", xp: gainXp(300) });
    }
    function openTyrant(id) {
      state.tyrantChests = state.tyrantChests.filter((chest) => chest.id !== id);
      state.marks = state.marks.filter((pin) => pin.id !== id);
      const gear = unowned(state, "tyrant");
      let text;
      if (!state.arms.includes("tyrantsmirk") && random() < 0.0005) {
        state.arms.push("tyrantsmirk");
        state.armId = "tyrantsmirk";
        text = "THE TYRANT'S SMIRK. The legendary firearm is yours.";
      } else if (gear && random() < 0.5) {
        state.relics.push(gear.id);
        text = gear.name + " was in the chest.";
      } else {
        const crowns = 500 + state.level * 25 + Math.floor(random() * 400);
        state.credits += crowns;
        text = "The chest held " + crowns + " crowns.";
      }
      signal("treasure", text, { x: state.boat.x, y: state.boat.y, kind: "chest", from: "tyrant" });
    }
    // Every step: the blessing's clock, the wager, the passenger come to port, who is in hail, and marks no longer needed.
    let hailIn = 0;
    function maintainNpcs(dt) {
      const boat = state.boat;
      if (state.blessing) {
        state.blessing.left = Math.max(0, state.blessing.until - state.time);
        if (state.blessing.left <= 0) { signal("blessing", state.blessing.name + " has faded", { key: state.blessing.key, stage: "end" }); state.blessing = null; }
      }
      const bet = state.wager;
      if (bet) {
        bet.left = Math.max(0, bet.left - dt);
        if (state.time >= bet.nextAt) {
          bet.theirs++;
          bet.nextAt = state.time + 16 + random() * 14;
          signal("wager", bet.name + " lands one", { mine: bet.mine, theirs: bet.theirs, need: bet.need, left: bet.left });
        }
        if (bet.mine >= bet.need) endWager(true, "Three. " + bet.name + " pays up, and not gladly.");
        else if (bet.theirs >= bet.need) endWager(false, bet.name + " got there first, and keeps the purse.");
        else if (bet.left <= 0) {
          if (bet.mine === bet.theirs) endWager(false, "Time. Neither of you made three: the stakes go back.", true);
          else endWager(bet.mine > bet.theirs, bet.mine > bet.theirs ? "Time. You are ahead, and that will do." : "Time. " + bet.name + " is ahead, and keeps the purse.");
        }
      }
      if (state.passenger && state.wrecked <= 0 && atPort()) {
        const fare = state.passenger;
        state.passenger = null;
        state.credits += fare.crowns;
        state.materials.pearl += 1;
        const text = fare.name + " steps ashore, and pays what was promised.";
        const tar = giveItem("tar", 2);
        signal("npc", text, { npc: "castaway", name: fare.name, text, ok: true, id: fare.id, stage: "home", crowns: fare.crowns, gained: [["pearl", 1]], items: tar ? [["tar", tar]] : [], xp: gainXp(40 + state.level * 4), x: boat.x, y: boat.y });
      }
      hailIn -= dt;
      if (hailIn > 0) return;
      hailIn = 0.3;
      let near = null, best = NPC_REACH;
      for (const item of state.creatures) {
        if (!item.npc || !item.visible || item.enemy) continue;
        const off = distance(item, boat);
        if (item.waved && off > 420) item.waved = false;
        if (item.asked && off > 420) item.asked = false;
        if (item.waved || marks.has("npc:" + item.id) || off > best) continue;
        near = item;
        best = off;
      }
      state.hail = near && state.wrecked <= 0 && !state.wager ? offerOf(near) : null;
      offerErrand(state.hail ? near : null);
      // A mark comes off the chart once what it pointed at is dealt with.
      if (state.marks.length) state.marks = state.marks.filter((pin) => !(pin.kind === "lair" ? state.slain[pin.id.replace(/\/lair$/, "/boss")] : pin.kind === "trial" ? [0, 1].every((n) => stageDone(pin.id, n)) :
        pin.kind === "chief" ? marks.has(pin.id) : pin.kind === "tyrant" ? !state.tyrantChests.some((chest) => chest.id === pin.id) : marks.has("dig:" + pin.id)));
    }

    // Every step: who is roused, who has been left, who has lain there too long; and `state.foe` for the interface.
    function maintainChiefs(dt) {
      let foe = null, nearest = Infinity;
      const boat = state.boat;
      for (const item of state.creatures) {
        if (!item.chief || !item.visible) continue;
        const range = distance(item, boat), over = item.level - state.level;
        if (item.downed) {
          // Left lying, or left behind: it gets its wind back and is gone into the dark for good.
          if (state.time > item.downUntil || range > CHIEF_HOME) {
            mark(item);
            signal("notice", item.name + " got its wind back and went down into the dark", { x: item.x, y: item.y, species: item.species });
          }
          continue;
        }
        if (!item.engaged) {
          // It turns on a boat that lingers close, unless it is shut in, far beneath notice, or far above caring.
          // (One that holds a stage of a gauntlet turns on any boat: that is what it is there for.)
          const minded = !item.sealed && state.wrecked <= 0 && (item.trial ? true : over < THREAT_RED && over > -THREAT_UNDER) && item.shown > 0.3;
          item.watch = clamp((item.watch || 0) + (minded && range < CHIEF_WAKE ? dt / 1.4 : -dt / 2), 0, 1);
          if (item.watch >= 1) wakeChief(item, "near");
          if (!item.engaged) continue;
        }
        if (range > CHIEF_LEASH || Math.hypot(boat.x - item.baseX, boat.y - item.baseY) > CHIEF_HOME || state.wrecked > 0) {
          // The boat has gone: it lets go, and is whole again by the time it is next found.
          item.engaged = false;
          item.hp = item.maxHp;
          settle(item);
          if (state.wrecked <= 0) signal("notice", item.name + " lets the boat go", { x: item.x, y: item.y, species: item.species, chief: true });
          continue;
        }
        if (range < nearest) { foe = item; nearest = range; }
      }
      state.foe = foe && { id: foe.id, name: foe.name, species: foe.species, level: foe.level, hp: foe.hp, maxHp: foe.maxHp, kind: "chief", threat: foe.threat,
        part: foe.stagePhase || 1, stagger: foe.stagger || 0, attack: foe.attack ? foe.attack.kind : null, trial: foe.trial || null, x: foe.x, y: foe.y };
      return foe ? 0.55 : 0;
    }
    // Inside a gauntlet: within TRIAL_WIDTH of the line from its first stage to the lair.
    function maintainTrial() {
      let found = null;
      const boat = state.boat;
      for (const way of state.landmarks) {
        if (way.kind !== "gauntlet") continue;
        let done = 0;
        way.stages.forEach((stage, n) => { stage.cleared = stageDone(way.id, n); if (stage.cleared) done++; });
        way.cleared = done === 3;
        const points = [...way.stages, way.lair];
        let off = Infinity;
        for (let k = 0; k + 1 < points.length; k++) {
          const a = points[k], b = points[k + 1], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((boat.x - a.x) * dx + (boat.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
          off = Math.min(off, Math.hypot(boat.x - a.x - dx * t, boat.y - a.y - dy * t));
        }
        if (off < TRIAL_WIDTH) found = { id: way.id, stage: Math.min(TRIAL_STAGES + 1, done + 1), of: TRIAL_STAGES + 1, name: way.name, cleared: done, done: way.cleared,
          names: [...way.stages.map((s) => s.name), species[way.final]?.name || "The last one"], levels: way.stages.map((s) => s.level) };
      }
      state.trial = found;
    }

    // `auto` is the gun that loads itself: it goes on firing while both hands are on the rod.
    // The gun as it fires now: the build, bent by the chosen mode.
    function gunNow() {
      const s = gunBuild(state), m = GUN_MODES[state.gunMode] || GUN_MODES.burst;
      return { ...s, mode: state.gunMode, range: s.range * m.range, blast: s.blast * m.blast, reload: s.reload * m.reload,
        count: m.one ? 1 : s.count, fan: m.one ? false : s.fan, damage: s.damage * m.damage * (m.one ? Math.max(1, s.count) : 1), pierce: s.pierce || Boolean(m.one) };
    }
    function fire(x, y, auto = false) {
      if (state.reel && !auto) return false;
      const handed = armInHand() ? fireArm(x, y, auto) : false;
      if (armInHand() && !boatArmed()) return handed;
      if (state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y) || state.time < fireAt) return handed;
      const stats = gunNow();
      const boat = state.boat;
      let dx = x - boat.x, dy = y - boat.y;
      const range = Math.hypot(dx, dy);
      if (range < 1) { dx = Math.cos(boat.angle); dy = Math.sin(boat.angle); } else { dx /= range; dy /= range; }
      fireAt = state.time + stats.reload;
      // The shot does not stop at the cursor: it carries on to the end of the gun's range unless something is in the way.
      const fromX = boat.x + dx * 16, fromY = boat.y + dy * 16;
      const guns=stats.count, center=Math.atan2(dy,dx);
      for (let k=0;k<guns;k++) {
        const angle=center+(stats.fan?(k%3-1)*.24:0), dx=Math.cos(angle),dy=Math.sin(angle);
        const off=stats.fan?(Math.floor(k/3)-(rig().guns-1)/2)*11:(k-(guns-1)/2)*11;
        const sx = fromX - dy * off, sy = fromY + dx * off;
        lob({ kind: "ball", flat: true, enemy: false, fromX: sx, fromY: sy, x: sx, y: sy, dx, dy, speed: stats.speed, range: stats.range, gone: 0,
          radius: stats.blast, damage: Math.round(stats.damage*(1+perks().damage)*100)/100, pierce: stats.pierce, life: stats.range / stats.speed, age: -k * 0.03 });
      }
      signal("fire", "", { x: fromX, y: fromY, toX: fromX + dx * stats.range, toY: fromY + dy * stats.range, angle: Math.atan2(dy, dx), guns, tier: state.gear.cannon, mode: stats.mode, auto });
      return true;
    }

    // The weapon in the angler's hands, on its own clock.
    let armAt = 0;
    const armInHand = () => (state.tool === "gun" ? armById[state.armId] || null : null);
    const boatArmed = () => state.gear.cannon > 1 || rig().guns > 1;
    function armStats(arm) {
      if (arm.secret) return { ...ARM_CLASS[arm.cls], ...SMIRK, damage: Math.max(1, Math.round(kitAt(Math.max(10, state.level)).dps * 2.2 * SMIRK.reload * 10) / 10) };
      const c = ARM_CLASS[arm.cls];
      let damage = kitAt(arm.level).dps * c.reload * c.share;
      if (!boatArmed()) { const own = gunNow(); damage = Math.max(damage, own.damage * (own.count || 1) / own.reload * c.reload); }
      return { ...c, damage: Math.max(1, Math.round(damage * 10) / 10) };
    }
    function fireArm(x, y, auto = false) {
      const arm = armInHand();
      if (!arm || (state.reel && !auto) || state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y) || state.time < armAt) return false;
      const stats = armStats(arm), boat = state.boat, angle = Math.atan2(y - boat.y, x - boat.x);
      armAt = state.time + stats.reload;
      const fromX = boat.x + Math.cos(angle) * 16, fromY = boat.y + Math.sin(angle) * 16;
      for (let k = 0; k < stats.shots; k++) {
        const a = angle + (random() - 0.5) * stats.spread, dx = Math.cos(a), dy = Math.sin(a);
        lob({ kind: "ball", flat: true, enemy: false, arm: arm.id, fromX, fromY, x: fromX, y: fromY, dx, dy, speed: stats.speed, range: stats.range, gone: 0,
          radius: stats.blast, damage: Math.round(stats.damage * (1 + perks().damage) * 100) / 100, pierce: stats.pierce || false, life: stats.range / stats.speed, age: 0 });
      }
      signal("armfire", "", { arm: arm.id, x: fromX, y: fromY, toX: fromX + Math.cos(angle) * stats.range, toY: fromY + Math.sin(angle) * stats.range, angle, auto });
      return true;
    }

    // What the player is doing now, kept current for the screen; a finished step pays and opens the next one.
    let storyAt = 0;
    function maintainStory() {
      const story = state.story;
      // (A keeper who has already lit a lamp is past the first lessons: the goal never lags behind the lamps.)
      while (state.lamps > 0 && STORY[story.step] && STORY[story.step].chapter === 0) story.step++;
      const step = STORY[story.step];
      if (!step) { story.now = null; return; }
      const chapter = CHAPTERS[step.chapter], have = Math.min(step.need, Number(step.at(state)) || 0);
      story.now = { chapter: step.chapter, title: chapter.name, text: step.text, hint: step.hint, have, need: step.need, pay: step.pay };
      if (state.time < storyAt || state.reel || state.haul || state.sinking || (state.boss && state.boss.stage === "fight")) return;
      if (story.chapter < step.chapter) {
        story.chapter = step.chapter; storyAt = state.time + (step.chapter ? 6 : 0);
        return void signal("story", "", { stage: "chapter", n: step.chapter + 1, title: chapter.name, line: chapter.line, x: state.boat.x, y: state.boat.y });
      }
      if (have < step.need) return;
      storyAt = state.time + 3;
      story.step++;
      if (story.afterLamp && story.step === 6) {
        story.step = story.afterLamp;
        delete story.afterLamp;
      }
      state.credits += step.pay.credits;
      state.materials.scale += step.pay.scale;
      const reward = { crowns: step.pay.credits, xp: gainXp(step.pay.xp), material: "scale", amount: step.pay.scale };
      receipt(step.text, reward);
      signal("story", step.text + " · done", { stage: "done", title: step.text, reward, pay: step.pay, x: state.boat.x, y: state.boat.y });
    }

    function maintainWeapon() {
      const stats=gunNow();
      state.reload = clamp(1 - (fireAt - state.time) / stats.reload, 0, 1);
      state.harpoonReady = clamp(1 - (harpoonAt - state.time) / HARPOON_COOLDOWN, 0, 1);
      state.netReady = clamp(1 - (netAt - state.time) / NET_COOLDOWN, 0, 1);
      // With the gun in hand it aims and fires by itself in the chosen mode (the late tiers do so whatever is in hand).
      state.gunTarget = null;
      const arm = armInHand(), armReady = Boolean(arm) && state.time >= armAt, gunReady = state.time >= fireAt && (!arm || boatArmed());
      if (!(stats.auto || state.tool === "gun") || !(armReady || gunReady) || state.wrecked > 0 || state.reel) return;
      let best = null, nearest = arm ? Math.max(ARM_CLASS[arm.cls].range, boatArmed() ? stats.range : 0) : stats.range;
      for (const item of state.creatures) {
        const data = species[item.species];
        if (!item.visible || !(data.hostile || data.npc ? item.alert && (data.hostile || item.enemy) : (item.stalker && item.stalker.phase !== "lurk") || fighting(item))) continue;
        // (It holds its fire on a grey ship that is only running away, and on one whose base has been broken:
        // the player can still shoot those by hand, and a grey one shot at turns and fights.)
        if (data.hostile && (item.routed || (item.level - state.level <= -THREAT_UNDER && !item.provoked))) continue;
        const range = distance(item, state.boat);
        if (range < nearest) { best = item; nearest = range; }
      }
      // It aims where the target will be when the shot gets there.
      if (best) {
        state.gunTarget = best.id;
        const lead = nearest / stats.speed * (best.v || 0);
        const tx = best.x + Math.cos(best.angle) * lead, ty = best.y + Math.sin(best.angle) * lead;
        // (Each fires only as far as it carries; `fire` takes the hand weapon with it.)
        if (gunReady && (!arm || nearest < stats.range)) fire(tx, ty, true);
        else if (armReady && nearest < ARM_CLASS[arm.cls].range) fireArm(tx, ty, true);
      }
    }
    const LANDED_AWAY = 240;
    function visible(item) {
      // A boss that has been killed stays dead for the voyage; asleep, it is there to be seen (the renderer draws its sleeping shape).
      return !!item && !marks.has(item.id) && !state.slain[item.id] && !marks.has("legend:" + item.species) && state.time >= (item.starts ?? 0);
    }

    function surface(item, data, dt) {
      let goal;
      if (data.hostile || data.vessel) goal = 1;
      else if (item.ambush) goal = 1;
      else if (item.stalker) goal = item.stalker.phase === "charge" ? 1 : item.stalker.phase === "lurk" ? 0.16 : 0.82;
      // Asleep it is a shadow. Now and then it lifts toward the light for a moment; watched, it comes up to look back.
      else if (data.boss) goal = !item.asleep ? 1 : item.stalking ? 0.6 : Math.max(0.05 + (item.watch || 0) * 0.3, (state.time / 34 + item.phase) % 1 > 0.88 ? 0.34 : 0);
      else if (item.chief && (item.engaged || item.downed)) goal = 1;
      else if (state.haul?.id === item.id) goal = state.haul.dive ? 0.2 : 1;
      else if (state.line?.targetId === item.id || state.reel?.id === item.id || item.ram) goal = 1;
      // Lamp oil shows what is down within its pool of light; chum brings what it has called all the way up.
      else if (!item.leaving && (item.lured > state.time || (lampOn && distance(item, state.boat) < lampOn))) goal = 1;
      else if (item.leaving || item.hide > 0 || item.nap > 0) goal = 0;
      else if (item.alarm > 0 && item.temper === "elusive") goal = 0;
      else {
        // A storm brings the rare ones up, and a bloom brings everything up to feed.
        const ev = state.event;
        const showing = ev?.kind === "bloom" && distance(item, ev) < ev.radius ? Math.max(item.showing, 0.6) : data.rare && state.storm > 0.5 ? Math.max(item.showing, 0.55) : item.showing;
        // (A radiant comes up about every twelve seconds, and is up a little over half the time.)
        goal = item.basks && !item.radiant ? (distance(item, state.boat) < 560 ? 1 : 0) : item.lurk && !item.radiant ? clamp((250 - distance(item, state.boat)) / 110, 0, 1) : item.radiant ? ((state.time / 12 + item.phase) % 1 > 1 - RADIANT_UP ? 1 : 0.1) : (state.time / item.period + item.phase) % 1 > 1 - showing ? 1 : 0;
      }
      // It goes under and keeps swimming, so it comes up next wherever that took it. It is never moved there.
      item.shown += (goal - item.shown) * (1 - Math.exp(-dt * (goal > item.shown ? 1.5 : 1.0)));
    }

    // Up where a hook can reach it, and not dug into the bottom.
    function catchable(item) {
      if (species[item.species].vessel || item.stalker || item.ambush === "elder") return false;
      if (species[item.species].machine) return false;
      // (A lanternlit one only while it glows: well up, not merely rising.)
      return species[item.species].boss ? true : item.shown > (item.mark === "lanternlit" ? 0.6 : 0.3) && item.buried < 0.5;
    }

    // ---- levels that answer the player (see docs/ecosystem.md, "Spawns and levels") ----------------------------
    // The place says how strong a thing would be; nothing is met more than a few levels over the player. The top
    // bosses (tier 3) are the exception: they are the level 50s, and rare. Whatever is already fighting is left alone.
    function fitLevel(item, data) {
      if (!item.level || item.worm || item.stalker || item.engaged || (data.boss && (BOSS_TIER[item.species] === 3 || !item.asleep)) || (item.hp != null && item.hp < item.maxHp)) return;
      const over = data.boss ? LEVEL_OVER.boss : item.chief ? LEVEL_OVER.alpha : data.hostile ? LEVEL_OVER.pirate : LEVEL_OVER.animal;
      item.placeLevel ??= item.level;
      const level = Math.min(item.placeLevel, state.level + over);
      if (level === item.level) return;
      // (Health follows the level, keeping whatever made this one stouter or slighter than usual.)
      const healthAt = data.boss ? (n) => bossHealth(item.species, n) : item.chief ? chiefHealth : PIRATES[item.species] ? (n) => pirateHealth(item.species, n) : null;
      if (healthAt && item.maxHp) item.hp = item.maxHp = Math.max(1, Math.round(item.maxHp * healthAt(level) / healthAt(item.level)));
      item.level = level;
    }

    // There is always something to take on: a named alpha near the player's level, and now and then a boss.
    const hunts = { alpha: { one: null, at: 25 }, boss: { one: null, at: 90 } };
    function huntSpot(boat) {
      for (let tries = 0; tries < 12; tries++) {
        const a = random() * TAU, r = HUNT_NEAR + random() * 200, x = boat.x + Math.cos(a) * r, y = boat.y + Math.sin(a) * r;
        if (Math.hypot(x, y) > HUNT_HOME && !isGround(biomeAt(x, y), Math.hypot(x, y)) && !state.islands.some((isle) => Math.hypot(isle.x - x, isle.y - y) < isle.radius + 120)) return { x, y, angle: a + Math.PI, biome: biomeAt(x, y) };
      }
      return null;
    }
    function spawnHunt(kind, spot) {
      const id = "hunt/" + kind + (state.challenges += 1);
      let item;
      if (kind === "alpha") {
        const level = clamp(state.level + Math.floor(random() * 3) - 1, 1, MAX_LEVEL);
        item = makeChief({ id, x: spot.x, y: spot.y, angle: spot.angle, level, ...chiefPick(spot.biome, random(), random()) }, { challenger: true });
      } else {
        const tier = state.level < 25 ? 0 : state.level < 36 ? 1 : 2;
        const pool = bossIds.filter((boss) => boss !== "abyssworm" && boss !== "custodian" && (BOSS_TIER[boss] ?? 1) === tier && !state.slain[boss] && (!BOSSES[boss].water || BOSSES[boss].water.includes(spot.biome)));
        if (!pool.length) return null;
        const boss = pool[Math.floor(random() * pool.length)], level = clamp(state.level + 1 + Math.floor(random() * 2), 6, MAX_LEVEL);
        item = entity(id, boss, spot.x, spot.y, spot.angle, seed ^ state.challenges);
        const hp = bossHealth(boss, level);
        Object.assign(item, { level, hp, maxHp: hp, asleep: true, challenger: true });
      }
      item.placeLevel = item.level;
      item.visible = true;
      guests.creatures.push(item);
      entities.set(item.id, item);
      syncGuests();
      signal("notice", (kind === "alpha" ? "An alpha is hunting nearby" : species[item.species].name + " stirs nearby") + " \u00b7 level " + item.level, { x: item.x, y: item.y });
      return item;
    }
    // One already in reach of the player's level (a sea's own chief or lair) counts: no second one is added.
    const huntable = (kind, boat) => state.creatures.some((item) => item.visible && !item.spent && !item.sealed && !item.downed && !item.lampGuard &&
      (kind === "alpha" ? item.chief : species[item.species].boss) && Math.abs((item.level || 1) - state.level) <= 5 && distance(item, boat) < 1500);
    function maintainHunts(dt) {
      const boat = state.boat;
      // (Only alphas come hunting. A boss is found in its own water, never dropped beside the boat.)
      for (const kind of ["alpha"]) {
        const hunt = hunts[kind], one = hunt.one;
        if (one) {
          const done = one.spent || state.slain[one.id] || one.downed, lost = !one.engaged && one.asleep !== false && distance(one, boat) > HUNT_LOSE;
          if (done || lost || !guests.creatures.includes(one)) {
            if (lost) { guests.creatures = guests.creatures.filter((other) => other !== one); syncGuests(); }
            hunt.one = null;
            hunt.at = HUNT_REST[kind];
          }
          continue;
        }
        // (The clock only runs out at sea, past the home waters, with nothing else going on.)
        if (state.level < HUNT_FROM[kind] || isGround(state.biome, Math.hypot(boat.x, boat.y)) || Math.hypot(boat.x, boat.y) < HUNT_HOME || state.wrecked > 0 || dockSpot()) continue;
        hunt.at -= dt;
        if (hunt.at > 0 || state.boss || state.foe || state.haul || state.reel) continue;
        const spot = !huntable(kind, boat) && huntSpot(boat);
        hunt.one = (spot && spawnHunt(kind, spot)) || null;
        if (!hunt.one) hunt.at = 30;
      }
    }

    // Bosses and alphas do not share water: they shove each other apart, and the stronger one drives the other off,
    // so a fight is never two of them at once.
    function maintainRivals(dt) {
      const big = state.creatures.filter((item) => item.visible && !item.spent && !item.sealed && !item.downed && !item.worm && !item.ambush && (item.chief || species[item.species].boss));
      for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) {
        let strong = big[i], weak = big[j];
        const gap = distance(strong, weak), room = (strong.size + weak.size) * 0.45 + RIVAL_ROOM;
        if (gap >= room) continue;
        const rank = (item) => (species[item.species].boss ? 1000 : 0) + (item.asleep === false || item.engaged ? 100 : 0) + (item.level || 1);
        if (rank(weak) > rank(strong)) [strong, weak] = [weak, strong];
        const a = gap > 1 ? Math.atan2(weak.y - strong.y, weak.x - strong.x) : (weak.phase || 0), push = Math.min(room - gap, 150 * dt);
        // (A sleeping boss is not shoved about; its neighbour takes its patch elsewhere.)
        weak.x += Math.cos(a) * push; weak.y += Math.sin(a) * push; weak.baseX += Math.cos(a) * push; weak.baseY += Math.sin(a) * push;
        const roused = strong.engaged || strong.asleep === false || weak.engaged || weak.asleep === false;
        if (!roused || state.time < (weak.clashAt ?? 0)) continue;
        weak.clashAt = state.time + RIVAL_CLASH;
        weak.x += Math.cos(a) * 60; weak.y += Math.sin(a) * 60; weak.baseX += Math.cos(a) * 60; weak.baseY += Math.sin(a) * 60;
        if (weak.chief && weak.engaged) {
          weak.engaged = false;
          settle(weak);
          signal("notice", (strong.name || species[strong.species].name) + " drives " + (weak.name || species[weak.species].name) + " off", { x: weak.x, y: weak.y, species: weak.species });
        }
        signal("clash", "", { x: (strong.x + weak.x) / 2, y: (strong.y + weak.y) / 2, size: Math.min(strong.size, weak.size) });
      }
    }

    function maintainEncounters(dt) {
      for (const item of entities.values()) {
        if (item.trial) item.sealed = sealedNow(item);
        item.visible = visible(item) && !item.sealed;
        item.spent = marks.has(item.id) || Boolean(state.slain[item.id]);
        if (!item.visible) continue;
        const data = species[item.species];
        if (!item.enemy) fitLevel(item, data);
        if (item.poison) {
          if (state.time > item.poison.until || !(item.hp > 0)) item.poison = null;
          else if (state.time >= item.poison.next) { item.poison.next += 0.5; wound(item, data, item.poison.dps * 0.5, "assist"); if (marks.has(item.id)) continue; }
        }
        // How its name should be coloured beside the player's level, and whether a gauntlet still shuts it in.
        if (data.hostile || data.boss || item.chief || item.mark || item.stalker) item.threat = threatOf(item.level || data.level || 1, state.level);
        if (item.trial) item.sealed = sealedNow(item);
        if (item.mark && !data.hostile) markLife(item, dt);
        const fromX = item.x, fromY = item.y;
        if (item.enemy) boaterFight(item, dt); else moveEntity(item, dt);
        // A last guard against any jump: nothing here covers more than this in one step.
        const moved = Math.hypot(item.x - fromX, item.y - fromY), most = 420 * dt + 0.01;
        if (moved > most) {
          item.x = fromX + (item.x - fromX) / moved * most;
          item.y = fromY + (item.y - fromY) / moved * most;
        }
        surface(item, data, dt);
        const range = distance(item, state.boat);
        if (data.rare && item.species !== "cairnback" && !item.chief && !item.radiant) {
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
      maintainShrine();
      maintainBoss(dt);
      maintainStalker(dt);
      maintainLamp();
      maintainHunts(dt);
      maintainRivals(dt);
      maintainAmbush(dt);
      maintainStory();
      state.dockAt = state.haul ? null : dockSpot();
      maintainFlotsam();
      maintainEggs(dt);
      maintainFrogs(dt);
      maintainSightings();
      maintainRadiant(dt);
      const city = state.landmarks.find((mark) => mark.kind === "metropolis" && distance(mark, state.boat) < 820);
      if (city && !marks.has("seen:" + city.id)) {
        marks.add("seen:" + city.id);
        signal("notice", "Streets. Rooftops. There was a world here before the water.", { x: state.boat.x, y: state.boat.y });
      }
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
          // Behind a dungeon it is not there yet. Otherwise: come inside its water and the count starts, eight seconds
          // for one of your own measure, more time for an outmatched boat; row clear and it lets you be.
          if (item.sealed) { item.stalking = false; item.watch = 0; continue; }
          if (!item.stalking && range < BOSS_NEAR) {
            item.stalking = true;
            item.escape = 1;
            item.fuse = clamp(8 + Math.max(0, (item.level || data.level || 1) - state.level) * 0.35, 8, 14);
            state.seen[item.species] = true;
            signal("omen", "Something vast is under you. Leave these waters now.", { x: item.x, y: item.y, species: item.species });
          }
          if (!item.stalking) continue;
          item.watch = 1;
          if (range > BOSS_NEAR + 120) {
            item.stalking = false;
            item.watch = 0;
            signal("notice", "You got clear", { x: item.x, y: item.y });
            continue;
          }
          item.escape -= dt / (item.fuse || 8);
          dread = Math.max(dread, 0.6 + (1 - item.escape) * 0.3);
          if (item.escape <= 0) { provoke(item); foe = item; nearest = -1; stage = "fight"; dread = 1; }
          else { foe = item; nearest = -1; stage = "stalk"; }
          continue;
        }
        if (data.boss) {
          if (range > BOSS_LEASH || Math.hypot(state.boat.x - item.baseX, state.boat.y - item.baseY) > BOSS_HOME || state.wrecked > 0) {
            item.asleep = true;
            item.stalking = false;
            item.watch = 0;
            item.hp = item.maxHp;
            settle(item);
            if (state.wrecked <= 0) signal("notice", the(data) + " sinks back into the dark", { x: item.x, y: item.y, species: item.species });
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
      // A chief roused is not on the boss bar (it has `state.foe`), but the sea darkens for it a little.
      dread = Math.max(dread, maintainChiefs(dt), wormDread());
      maintainTrial();
      state.dread += (dread - state.dread) * (1 - Math.exp(-dt * (dread > state.dread ? 0.9 : 0.5)));
      const data = foe && species[foe.species];
      // (`phase` here is the old word for "awake"; which of its three fighting phases a boss is in is `part`.)
      state.boss = foe && { id: foe.id, species: foe.species, name: foe.name || data.name, level: foe.level || data.level || 1, stage, escape: stage === "stalk" ? clamp(foe.escape, 0, 1) : 0, seconds: stage === "stalk" ? Math.ceil(clamp(foe.escape, 0, 1) * (foe.fuse || 8)) : 0,
        health: foe.hp, maxHealth: foe.maxHp, active: stage === "fight", phase: "awake", x: foe.x, y: foe.y, threat: threatOf(foe.level || data.level || 1, state.level),
        part: data.boss ? foe.stagePhase || 1 : 1, stagger: data.boss ? foe.stagger || 0 : 0, attack: data.boss && foe.attack ? foe.attack.kind : null,
        enraged: Boolean(data.boss && foe.enraged), mark: foe.mark || null, weather: (data.boss && BOSSES[foe.species] && BOSSES[foe.species].weather) || null };
    }

    // `hooked`: a cast woke it. Otherwise the boat stayed over it too long.
    function provoke(item, hooked = false) {
      const data = species[item.species];
      item.asleep = false;
      item.stalking = false;
      item.watch = 0;
      item.hp = item.maxHp;
      settle(item);
      item.moveAt = state.time + 2.4;
      item.fight = { began: state.time, dealt: 0, assisted: 0, guarded: false, guards: 0, assistAt: state.time + 3 };
      state.seen[item.species] = true;
      signal("boss", hooked ? "The hook has caught on something alive. " + the(data) + " is coming up." : the(data) + " has made up its mind.",
        { x: item.x, y: item.y, species: item.species, level: item.level || data.level || 1, id: item.id });
      return true;
    }

    // `kind` is "ram" or "storm" for the blows a whale companion breaks; the hat turns a share of everything.
    // A boss's blow (`kind` "boss") is turned by armour too, but never by more than `BOSS_ARMOR_CAP`.
    function damage(amount, source, message, kind, hazard) {
      if (state.wrecked > 0 || state.spoils) return;
      const p = perks(), kept = (1 - Math.min(kind === "boss" || kind === "chief" ? BOSS_ARMOR_CAP : 0.6, p.armor)) * (kind === "ram" || kind === "storm" ? 1 - Math.min(0.6, p.guard) : 1);
      if (kept < 1) amount = Math.max(1, Math.round(amount * kept));
      amount = Math.min(amount, Math.ceil(state.boat.maxHull * 0.5));   // nothing sinks a whole boat in one blow
      // A ward charm takes half of one blow, and is spent.
      const warded = amount > 0 && Boolean(buffOf("ward"));
      if (warded) { amount = Math.max(1, Math.round(amount / 2)); endBuff("ward", "spent"); }
      state.boat.hull = Math.max(0, state.boat.hull - amount);
      let impact;
      if (hazard || source && (kind === "ram" || kind === "haul" || source.enemy)) {
        const b = state.boat, origin = hazard || source;
        let dx = b.x - origin.x, dy = b.y - origin.y;
        if (Math.hypot(dx, dy) < 5) { dx = b.x - source.x; dy = b.y - source.y; }
        const angle = hazard?.shape === "line" ? hazard.angle :
          Math.hypot(dx, dy) > 1 ? Math.atan2(dy, dx) : b.angle + Math.PI;
        const force = clamp((hazard ? .52 : .22) + amount / b.maxHull, .25, 1);
        // Feed the impulse through ordinary sailing drag and collision handling. Keep steering live.
        const kick = force * (hazard?.kind === "whirl" ? 125 : 270);
        if (b.hull > 0) {
          b.vx = b.vx * .45 + Math.cos(angle) * kick;
          b.vy = b.vy * .45 + Math.sin(angle) * kick;
        }
        impact = { angle, force, heading: b.angle };
      }
      signal("damage", message, { x: state.boat.x, y: state.boat.y, amount, species: source?.species, kind, warded, impact });
      if (state.boat.hull > 0) return;
      // What was at work goes down with the hull.
      for (const one of [...state.buffs]) endBuff(one.id, "wrecked");
      if (state.line) endLine("The line went slack", "wrecked");
      const boat = state.boat;
      boat.vx = 0;
      boat.vy = 0;
      state.shots.length = 0;
      state.hazards = [];
      state.boss = null;
      state.foe = null;
      // A wager is lost with the boat.
      if (state.wager) endWager(false, "The boat went down, and the stake with it");
      state.blocked = null;
      state.drift.x = state.drift.y = 0;
      state.wrecked = 4.4;
      state.sinking = true;
      signal("wreck", "The boat is going down", { x: boat.x, y: boat.y });
    }

    // After a wreck the sea puts the boat down somewhere else, whole. Nothing is taken.
    const TOO_FAR_OVER = 15, BY_THE_LAMP = 1600;   // story lamps stand in water up to fourteen levels over their own
    const beyondMe = (x, y) => { if (Math.hypot(x, y) <= HOME_CALM || dangerAt(biomeAt(x, y), Math.hypot(x, y)) <= state.level + TOO_FAR_OVER) return false;
      const lamp = state.lamps < 30 && lampSpot(state.lamps); return !(lamp && Math.hypot(lamp.x - x, lamp.y - y) < BY_THE_LAMP); };
    // A lamp keeper's health: the early ones are shorter fights, full by the twelfth, and the few that hit far harder than
    // their neighbours (measured by a dodging bot) are shortened so the chain has no walls in it.
    const KEEPER_EASE = { hearthback: 0.92, lilyking: 0.88, rootmother: 0.85, reefcolossus: 0.72, hydra: 0.72, stormroc: 0.62, lanternwidow: 0.7, wreckbearer: 0.5 };
    const keeperHealth = (spot, n) => Math.round(bossHealth(spot.boss, spot.level) * clamp(0.28 + n * 0.065, 0.28, 1) * (KEEPER_EASE[spot.boss] || 1));
    function washUp(paid = false) {
      const boat = state.boat;
      const from = { x: boat.x, y: boat.y };
      // Somewhere else, in open water: at least 300 from any shore, 900 from any boss (asleep or not, loaded or
      // not: the atlas knows where they all are) and 600 from anything hostile. The best of forty tries is taken.
      let best = null, most = -Infinity;
      for (let attempt = 0; attempt < 40; attempt++) {
        const home = distance(from, state.port), angle = home > 1400 ? Math.atan2(state.port.y - from.y, state.port.x - from.x) + (random() - 0.5) * 1.8 : random() * TAU, reach = 800 + random() * 1500;
        const x = from.x + Math.cos(angle) * reach, y = from.y + Math.sin(angle) * reach;
        boat.x = x;
        boat.y = y;
        currentChunk = "";
        refreshNeighborhood();
        let room = Infinity;
        for (const island of state.islands) room = Math.min(room, distance(island, boat) - island.radius - 300);
        for (const lair of atlas.around(x, y, 1500).lairs) if (!state.slain[lair.bossId]) room = Math.min(room, distance(lair, boat) - 900);
        for (const item of state.creatures) {
          const data = species[item.species];
          if (!item.visible || !(data.hostile || data.boss || data.vessel)) continue;
          room = Math.min(room, distance(item, boat) - (data.boss ? 900 : data.hostile ? 600 : 260));
        }
        if (room > most) { most = room; best = { x, y }; }
        if (room >= 0) break;
      }
      // Nobody wakes in water far above them: if the best place found is, the boat is brought home.
      const tooStrong = beyondMe(best.x, best.y);
      if (tooStrong) best = { x: state.port.x, y: state.port.y };
      boat.x = best.x;
      boat.y = best.y;
      currentChunk = "";
      refreshNeighborhood();
      boat.angle = random() * TAU;
      // The first few levels the sea gives everything back. After that it keeps something: the hull comes back half
      // mended, and a tenth of the purse (200 crowns at most) is gone with the wreck.
      const lost = !paid && state.level >= 4 ? Math.min(200, Math.floor(state.credits * 0.1)) : 0;
      state.credits -= lost;
      if (!paid) boat.hull = state.level >= 4 ? Math.ceil(boat.maxHull * 0.5) : boat.maxHull;
      openWater.x = boat.x;
      openWater.y = boat.y;
      state.sinking = false;
      state.net = null;
      towFresh = true;
      // Whoever sailed with the boat is scattered by the wreck, and an errand in hand is forgotten.
      loseFleet();
      state.biome = biomeAt(boat.x, boat.y);
      const woke = tooStrong ? "You wake at the home mooring." : "You wake adrift in water you do not know.";
      signal("adrift", state.level >= 4 ? woke + " The hull is half mended" + (lost ? ", and " + lost + " crowns went down with the wreck." : ".") : woke + " The hull is whole again.", { x: boat.x, y: boat.y, lost });
    }

    const {sprintMost, sprint, stopSprint, dash, updateSailing} = globalThis.HushSailing.create({
      state, rig, perks, sailSpeed, entities, visible, signal, distance, turn, clamp, haulPhase,
      openWater, biomeAt, biomes, touchesIsland, tonic: () => buffOf("tonic") ? itemById.tonic : null,
      rules: {SPRINT_MAX, SPRINT_KEEL, SPRINT_TEN, SPRINT_REST, SPRINT_SPEED, SPRINT_DRAIN,
        SPRINT_YANK, SPRINT_BACK, SPRINT_GAIN, SPRINT_SPENT, DASH_SECONDS, HAUL_SAIL, HAUL_YANK, BUMP_SPEED, BUMP_EVERY}
    });

    // ---- solid things ----------------------------------------------------------------------------------------------
    // Scenery the renderer has placed (icebergs, trunks, stacks): `world.setSolids(key, list)` gives the circles
    // ({ x, y, r }) of one piece of it under a key of the renderer's choosing; null or an empty list takes the key away.
    // Never saved. Each set keeps a circle round the whole of it, so far sets cost one test.
    const solids = new Map();
    function setSolids(key, list) {
      key = String(key);
      const clean = [];
      for (const one of Array.isArray(list) ? list : []) {
        const x = Number(one?.x), y = Number(one?.y), r = Number(one?.r);
        if (Number.isFinite(x) && Number.isFinite(y) && r > 0) clean.push({ x, y, r, key });
      }
      if (!clean.length) { solids.delete(key); return 0; }
      let cx = 0, cy = 0, reach = 0;
      for (const one of clean) { cx += one.x / clean.length; cy += one.y / clean.length; }
      for (const one of clean) reach = Math.max(reach, Math.hypot(one.x - cx, one.y - cy) + one.r);
      solids.set(key, { list: clean, x: cx, y: cy, reach });
      return clean.length;
    }
    function solidsNear(x, y, reach, each) {
      for (const set of solids.values()) {
        if (Math.hypot(x - set.x, y - set.y) > set.reach + reach) continue;
        for (const one of set.list) each(one);
      }
    }
    // The solid a circle of `r` at x, y is furthest into ({ x, y, r, key }), or null.
    function solidAt(x, y, r = 0) {
      let found = null, least = 0;
      solidsNear(x, y, r, (one) => {
        const gap = Math.hypot(x - one.x, y - one.y) - one.r - r;
        if (gap < least) { least = gap; found = one; }
      });
      return found;
    }
    const islandR = (island) => Math.max(island.radius || 0, (island.size || 0) * 0.36);
    // The shape a craft has on the water: a capsule along its heading ({ half, r }: `half` 0 is a circle). A fort has
    // none of its own (its island is the solid thing). Kept on the entity as `solid` for whoever draws it.
    function hullOf(item, data) {
      if (item.solid !== undefined) return item.solid;
      if (data.hostile && !data.speed) return (item.solid = null);
      if (data.vessel && !data.npc) return (item.solid = { half: 0, r: item.size * TRADER_R });
      const r = Math.max(SHIP_LEAST, item.size * SHIP_BEAM);
      return (item.solid = { half: Math.max(0, item.size * 0.5 - r), r });
    }
    // How far a circle of `r` at x, y is into a capsule lying at `item`: [overlap, nx, ny] (the way out), or null.
    const touch = [0, 0, 0];
    function into(item, half, radius, x, y, r) {
      const ax = Math.cos(item.angle || 0), ay = Math.sin(item.angle || 0);
      const along = clamp((x - item.x) * ax + (y - item.y) * ay, -half, half);
      const ox = x - item.x - ax * along, oy = y - item.y - ay * along, off = Math.hypot(ox, oy), overlap = radius + r - off;
      if (overlap <= 0) return null;
      touch[0] = overlap;
      // (Dead centre has no way out of its own: abeam will do.)
      touch[1] = off > 0.01 ? ox / off : -ay;
      touch[2] = off > 0.01 ? oy / off : ax;
      return touch;
    }
    // A ship does not sail at rock. If an island or a solid stands in its way inside what it covers in the next second
    // or two (and nearer than where it is going), it lays off to pass it on the side its course already leans.
    function roundRock(item, aim, speed, far) {
      const look = 70 + speed * 1.6, ax = Math.cos(aim), ay = Math.sin(aim), mine = (item.solid?.r ?? item.size * SHIP_BEAM) + 16;
      let rock = null, nearest = Infinity;
      const test = (ox, oy, or) => {
        const dx = ox - item.x, dy = oy - item.y, d = Math.hypot(dx, dy), room = or + mine;
        if (d > room + look || d - room > far) return;
        if (d > room && (dx * ax + dy * ay < 0 || Math.abs(dx * ay - dy * ax) > room)) return;
        if (d - room < nearest) { nearest = d - room; rock = [dx, dy, d, room]; }
      };
      for (const island of state.islands) test(island.x, island.y, islandR(island));
      solidsNear(item.x, item.y, look + mine, (one) => test(one.x, one.y, one.r));
      if (!rock) return aim;
      const toward = Math.atan2(rock[1], rock[0]), lean = Math.sin(aim - toward) >= 0 ? 1 : -1;
      return toward + lean * (rock[2] > rock[3] ? Math.min(Math.PI / 2, Math.asin(rock[3] / rock[2]) + 0.05) : Math.PI / 2 + 0.6);
    }
    const bumpAt = new Map();
    // A touch worth hearing: `with` is "ship" (hostile), "trader", "craft" (a wanderer), "animal", "solid" or "island".
    function bump(id, kind, x, y, speed, more) {
      if (speed < BUMP_SPEED || state.time < (bumpAt.get(id) ?? 0)) return false;
      bumpAt.set(id, state.time + BUMP_EVERY);
      if (bumpAt.size > 200) for (const [key, until] of bumpAt) if (until < state.time) bumpAt.delete(key);
      signal("bump", "", { x, y, with: kind, speed, damage: 0, ...more });
      return true;
    }
    // Every step, after everything has moved. Craft are put out of each other (the lighter gives more way), then out of
    // scenery, then out of islands. Then the boat: off craft (it gives way; they do not), eased off big animals that
    // are up, out of scenery, and last out of islands. If rock put the boat back, whatever is still into it is moved
    // instead, so nothing is ever pressed into rock by something else.
    const craft = [];
    function settleSolids(dt) {
      const boat = state.boat;
      craft.length = 0;
      for (const item of state.creatures) {
        if (!item.visible) continue;
        const data = species[item.species];
        if ((data.hostile || data.vessel) && hullOf(item, data)) craft.push(item);
      }
      for (let i = 0; i < craft.length; i++) {
        const one = craft[i], r1 = one.size * TRADER_R;
        for (let j = i + 1; j < craft.length; j++) {
          const two = craft[j], dx = two.x - one.x, dy = two.y - one.y, off = Math.hypot(dx, dy), overlap = r1 + two.size * TRADER_R - off;
          if (overlap <= 0) continue;
          const nx = off > 0.01 ? dx / off : 1, ny = off > 0.01 ? dy / off : 0, share = two.size / (one.size + two.size);
          one.x -= nx * overlap * share;
          one.y -= ny * overlap * share;
          two.x += nx * overlap * (1 - share);
          two.y += ny * overlap * (1 - share);
        }
      }
      for (const item of craft) {
        const r = item.solid.r;
        solidsNear(item.x, item.y, r, (one) => {
          const dx = item.x - one.x, dy = item.y - one.y, off = Math.hypot(dx, dy), overlap = one.r + r - off;
          if (overlap <= 0) return;
          item.x += (off > 0.01 ? dx / off : 1) * overlap;
          item.y += (off > 0.01 ? dy / off : 0) * overlap;
        });
        for (const island of state.islands) {
          const dx = item.x - island.x, dy = item.y - island.y, off = Math.hypot(dx, dy), overlap = islandR(island) + r - off;
          if (overlap <= 0) continue;
          item.x += (off > 0.01 ? dx / off : 1) * overlap;
          item.y += (off > 0.01 ? dy / off : 0) * overlap;
        }
      }
      if (state.wrecked > 0 || state.sinking) return;
      const turned = (nx, ny) => {
        // What way the boat had into the thing is lost; what it had along it is kept, so it slides.
        const inward = boat.vx * nx + boat.vy * ny;
        if (inward < 0) { boat.vx -= inward * nx; boat.vy -= inward * ny; }
        return -inward;
      };
      let held = false;
      for (let pass = 0; pass < 3; pass++) {
        let shoved = false, rocked = false;
        for (const item of craft) {
          const hit = into(item, item.solid.half, item.solid.r, boat.x, boat.y, BOAT_R);
          if (!hit) continue;
          const [overlap, nx, ny] = hit;
          if (held) {
            item.x -= nx * overlap;
            item.y -= ny * overlap;
            continue;
          }
          const data = species[item.species], theirs = (item.v || 0) * (Math.cos(item.angle || 0) * nx + Math.sin(item.angle || 0) * ny);
          const own = turned(nx, ny), x = boat.x - nx * BOAT_R, y = boat.y - ny * BOAT_R;
          boat.x += nx * overlap;
          boat.y += ny * overlap;
          shoved = true;
          if (!bump(item.id, data.hostile ? "ship" : data.npc ? "craft" : "trader", x, y, own + Math.max(0, theirs), { id: item.id, species: item.species })) continue;
          // Only a hostile hull costs anything, and only the boat's own way into it: being run down is the raider's rule.
          if (data.hostile && own > BUMP_FAST) {
            damage(Math.max(1, Math.round(boat.maxHull * Math.min(BUMP_MOST, BUMP_HARM * own / BUMP_FAST))), item, "The hull struck the " + (item.name || data.name), "bump");
            if (state.wrecked > 0) return;
          }
        }
        if (pass === 0) {
          for (const item of state.creatures) {
            if (!item.visible || item.size < BIG_SIZE || item.buried > 0.5 || item.downed) continue;
            const data = species[item.species];
            if (data.hostile || data.vessel || data.machine || (data.boss ? item.asleep : !(item.shown > BIG_SHOWN))) continue;
            if (item.id === state.line?.targetId || item.id === state.haul?.id) continue;
            // (A boss is a round thing; the rest are as long as they swim.)
            const hit = data.boss ? into(item, 0, item.size * 0.2, boat.x, boat.y, BOAT_R) : into(item, item.size * BIG_HALF, item.size * BIG_BEAM, boat.x, boat.y, BOAT_R);
            if (!hit) continue;
            const [overlap, nx, ny] = hit, ease = Math.min(overlap, (SOFT_PUSH + overlap * 3) * dt);
            const inward = boat.vx * nx + boat.vy * ny;
            boat.x += nx * ease;
            boat.y += ny * ease;
            if (inward < 0) { const k = Math.min(1, dt * 5); boat.vx -= inward * nx * k; boat.vy -= inward * ny * k; }
            shoved = true;
            bump(item.id, "animal", boat.x - nx * BOAT_R, boat.y - ny * BOAT_R, Math.max(0, -inward), { id: item.id, species: item.species });
          }
        }
        solidsNear(boat.x, boat.y, BOAT_R, (one) => {
          const dx = boat.x - one.x, dy = boat.y - one.y, off = Math.hypot(dx, dy), overlap = one.r + BOAT_R - off;
          if (overlap <= 0) return;
          const nx = off > 0.01 ? dx / off : 1, ny = off > 0.01 ? dy / off : 0, own = turned(nx, ny);
          boat.x += nx * overlap;
          boat.y += ny * overlap;
          rocked = true;
          if (bump("solid:" + one.key, "solid", one.x + nx * one.r, one.y + ny * one.r, own, { key: one.key }) && one.key === "worm" && state.worm) state.worm.next = Math.min(state.worm.next, state.time + HUMP_HURRY);
        });
        // Islands last: whatever the pushes above did, the boat does not end inside one.
        for (const island of state.islands) {
          if (!touchesIsland(island, boat.x, boat.y)) continue;
          const dx = boat.x - island.x, dy = boat.y - island.y, off = Math.hypot(dx, dy), nx = off > 0.01 ? dx / off : 1, ny = off > 0.01 ? dy / off : 0;
          for (let step = 0; step < 60 && touchesIsland(island, boat.x, boat.y); step++) { boat.x += nx * 2; boat.y += ny * 2; }
          turned(nx, ny);
          rocked = true;
        }
        if (!shoved && !rocked) break;
        held = rocked;
      }
    }

    // ---- the graveyard of ships, and what sleeps under it ---------------------------------------------------------
    // A graveyard is a landmark (`kind: "graveyard"`, `radius`, `wrecks`, `level`, `wormId`): the first lies
    // GRAVE_FIRST from the mooring, the rest are dealt one to a square of GRAVE_CELL past GRAVE_FAR. None stands on a
    // lair, a port or a pirate base.
    function graveFirst() {
      if (graveOne) return graveOne;
      const night = realmsOf(seed).find((z) => z.id === "night");
      return (graveOne = graveMake("grave:first", night.x, night.y, 0));
    }
    function graveIn(i, j) {
      const key = i + "," + j;
      if (graveCells.has(key)) return graveCells.get(key);
      let made = null;
      // (There is one graveyard and one worm, in the unlit sea.)
      if (GRAVE_RATE < 0) {
        const x = Math.round((i + 0.25 + 0.5 * hash(i, j, seed ^ 0x1f3d)) * GRAVE_CELL), y = Math.round((j + 0.25 + 0.5 * hash(j, i, seed ^ 0x2c5b)) * GRAVE_CELL), first = graveFirst();
        if (Math.hypot(x - PORT.x, y - PORT.y) > GRAVE_FAR && Math.hypot(x - first.x, y - first.y) > GRAVE_R * 2 + 600 && graveClear(x, y)) made = graveMake("grave:" + key, x, y, Math.abs(i * 131 + j * 17) + 1);
      }
      if (graveCells.size > 400) graveCells.clear();
      graveCells.set(key, made);
      return made;
    }
    // Every graveyard whose middle is within `reach` of a point.
    function gravesNear(x, y, reach) {
      const list = [], first = graveFirst();
      if (Math.hypot(first.x - x, first.y - y) <= reach) list.push(first);
      for (let j = Math.floor((y - reach) / GRAVE_CELL); j <= Math.floor((y + reach) / GRAVE_CELL); j++) {
        for (let i = Math.floor((x - reach) / GRAVE_CELL); i <= Math.floor((x + reach) / GRAVE_CELL); i++) {
          const one = graveIn(i, j);
          if (one && Math.hypot(one.x - x, one.y - y) <= reach) list.push(one);
        }
      }
      return list;
    }
    // `state.worm` while a graveyard is near, null otherwise: { id, field, x, y (the middle of the field), radius,
    // stage ("sleep" | "stir" | "rise" | "fight" | "gone"), humps: [{ n, x, y, r, up (0..1), angle, at, sinking }],
    // head: { x, y, up, angle } | null, hp, maxHp, level, name, length, count (humps so far), next (when the next comes) }.
    // Inside the field its back comes up one hump at a time along the boat's course. A hump that is up is rock
    // (`setSolids("worm", ...)`). After the fifth has risen, or a cast or a shot into one, the head comes up ahead
    // of the boat and it fights as a boss (`state.boss`); the head is then an animal in `state.creatures` with the
    // worm's id. Leave the field and all of it sinks back to sleep. Never saved, except that it has been killed.
    let wormBody = null, wormSolid = "", wormLook = 0, wormField = null;
    const wormSay = (stage, text, more) => signal("worm", text, { stage, id: state.worm.id, x: state.worm.x, y: state.worm.y, level: state.worm.level, ...more });
    function wormHump() {
      const worm = state.worm, boat = state.boat, speed = Math.hypot(boat.vx, boat.vy), heading = speed > 20 ? Math.atan2(boat.vy, boat.vx) : boat.angle;
      const n = worm.count + 1, side = n % 2 ? 1 : -1, r = HUMP_R[0] + random() * (HUMP_R[1] - HUMP_R[0]);
      let x = 0, y = 0;
      for (let k = 0; k < 8; k++) {
        // Ahead of where the boat will be when it has risen, a little to one side and then the other: a winding line.
        const ahead = r + BOAT_R + 80 + random() * 70 + speed * (0.9 - k * 0.1), aside = side * (30 + random() * 60) * (k % 2 ? -1 : 1), a = heading + (k > 3 ? (random() - 0.5) * 2.4 : 0);
        x = boat.x + Math.cos(a) * ahead - Math.sin(a) * aside;
        y = boat.y + Math.sin(a) * ahead + Math.cos(a) * aside;
        const out = Math.hypot(x - worm.x, y - worm.y), most = worm.radius - r - 20;
        if (out > most) { x = worm.x + (x - worm.x) / out * most; y = worm.y + (y - worm.y) / out * most; }
        const clear = Math.hypot(x - boat.x, y - boat.y) > r + BOAT_R + 40 && !worm.humps.some((other) => Math.hypot(other.x - x, other.y - y) < other.r + r + 16) &&
          !state.islands.some((island) => Math.hypot(island.x - x, island.y - y) < islandR(island) + r + 30);
        if (clear) break;
      }
      const hump = { n, x, y, r, up: 0, angle: heading + side * 0.5, at: state.time, sinking: false };
      worm.count = n;
      worm.humps.push(hump);
      const up = worm.humps.filter((one) => !one.sinking);
      if (up.length > HUMP_MOST) up[0].sinking = true;
      worm.next = state.time + HUMP_EVERY[0] + random() * (HUMP_EVERY[1] - HUMP_EVERY[0]);
      wormSay("hump", n === 1 ? "Something breaks the surface ahead. It was not there before." : "", { hump: { n, x, y, r, angle: hump.angle }, count: n });
    }
    // A cast or a shot that lands on a hump wakes it at once.
    function wormStruck(x, y) {
      const worm = state.worm;
      if (!worm || worm.stage !== "stir") return false;
      if (!worm.humps.some((hump) => hump.up > 0.3 && Math.hypot(hump.x - x, hump.y - y) < hump.r + 30)) return false;
      worm.struck = true;
      return true;
    }
    function wormSink(text) {
      const worm = state.worm;
      for (const hump of worm.humps) hump.sinking = true;
      if (wormBody) {
        state.hazards = state.hazards.filter((h) => h.from !== wormBody.id);
        guests.creatures = guests.creatures.filter((item) => item !== wormBody);
        wormBody = null;
        syncGuests();
      }
      Object.assign(worm, { stage: "sleep", head: null, count: 0, next: 0, struck: false, hp: worm.maxHp });
      wormSay("sleep", text);
    }
    const wormDread = () => {
      const worm = state.worm;
      return !worm ? 0 : worm.stage === "stir" ? Math.min(0.9, 0.45 + 0.09 * worm.count) : worm.stage === "rise" ? 0.95 : 0;
    };
    function maintainWorm(dt) {
      const boat = state.boat;
      // Which field is near is looked up twice a second.
      wormLook -= dt;
      if (wormLook <= 0) {
        wormLook = 0.5;
        wormField = null;
        let least = GRAVE_R + 700;
        for (const field of gravesNear(boat.x, boat.y, least)) { const off = distance(field, boat); if (off < least) { least = off; wormField = field; } }
      }
      const field = wormField;
      let worm = state.worm;
      if (!field || (worm && worm.field !== field.id)) {
        if (worm) {
          if (wormBody) wormSink("");
          if (wormSolid) { setSolids("worm", null); wormSolid = ""; }
          state.worm = worm = null;
        }
        if (!field) return;
      }
      if (!worm) {
        const health = bossHealth("abyssworm", field.level);
        worm = state.worm = { id: field.wormId, field: field.id, x: field.x, y: field.y, radius: field.radius, stage: state.slain[field.wormId] ? "gone" : "sleep", humps: [], head: null,
          hp: health, maxHp: health, level: field.level, name: species.abyssworm.name, length: WORM_LEN, count: 0, next: 0, struck: false };
      }
      // Its back rises and sinks whatever else is going on.
      for (const hump of worm.humps) hump.up = clamp(hump.up + (hump.sinking ? -dt / HUMP_SINK : dt / HUMP_RISE), 0, 1);
      if (worm.humps.some((hump) => hump.sinking && hump.up <= 0)) worm.humps = worm.humps.filter((hump) => !(hump.sinking && hump.up <= 0));
      const inside = distance(boat, worm) < worm.radius && state.wrecked <= 0 && !state.sinking;
      if (worm.stage === "sleep") {
        if (!inside) worm.next = 0;
        else if (!worm.next) worm.next = state.time + 2.5;
        else if (state.time >= worm.next) { worm.stage = "stir"; wormSay("stir", "The water under the wrecks is moving."); wormHump(); }
      } else if (worm.stage === "stir") {
        if (!inside) wormSink("It sinks back among the wrecks.");
        else {
          if (state.time >= worm.next) wormHump();
          if (worm.struck || worm.humps.some((hump) => hump.n >= HUMP_WAKE && hump.up >= 1)) {
            // The head comes up ahead of the boat, inside the field, looking at it.
            const speed = Math.hypot(boat.vx, boat.vy), heading = speed > 20 ? Math.atan2(boat.vy, boat.vx) : boat.angle;
            let x = boat.x + Math.cos(heading) * 280, y = boat.y + Math.sin(heading) * 280;
            const out = Math.hypot(x - worm.x, y - worm.y), most = worm.radius - 220;
            if (out > most) { x = worm.x + (x - worm.x) / out * most; y = worm.y + (y - worm.y) / out * most; }
            worm.stage = "rise";
            worm.head = { x, y, up: 0, angle: Math.atan2(boat.y - y, boat.x - x) };
            wormSay("rise", "The islands were its back.", { head: { x, y }, count: worm.count });
          }
        }
      } else if (worm.stage === "rise") {
        if (!inside) wormSink("It sinks back among the wrecks.");
        else {
          const head = worm.head;
          head.up = Math.min(1, head.up + dt / HEAD_RISE);
          head.angle = Math.atan2(boat.y - head.y, boat.x - head.x);
          if (head.up >= 1) {
            const body = entity(worm.id, "abyssworm", head.x, head.y, head.angle, seed);
            Object.assign(body, { level: worm.level, hp: worm.maxHp, maxHp: worm.maxHp, worm: true, shown: 1, name: worm.name });
            wormBody = body;
            guests.creatures.push(body);
            syncGuests();
            worm.stage = "fight";
            provoke(body);
            wormSay("fight", "", { head: { x: head.x, y: head.y } });
          }
        }
      } else if (worm.stage === "fight") {
        const body = wormBody;
        if (state.slain[worm.id]) {
          // Dead: what was up goes down for good, and the wrecks give up what they held.
          const crowns = 1500 + 50 * worm.level;
          state.credits += crowns;
          for (const hump of worm.humps) hump.sinking = true;
          guests.creatures = guests.creatures.filter((item) => item !== body);
          wormBody = null;
          Object.assign(worm, { stage: "gone", head: null, hp: 0 });
          wormSay("gone", "The Fathomless is dead. The graveyard gives up its dead men's money \u00b7 +" + crowns + " crowns", { crowns });
        } else if (!body || body.asleep || !inside || !entities.has(body.id)) wormSink("It sinks back among the wrecks.");
        else {
          worm.hp = body.hp;
          Object.assign(worm.head, { x: body.x, y: body.y, angle: body.angle, up: 1 });
        }
      }
      // What is up is rock.
      const hard = worm.humps.filter((hump) => hump.up >= HUMP_HARD), sig = hard.map((hump) => hump.n).join(",");
      if (sig !== wormSolid) {
        wormSolid = sig;
        setSolids("worm", hard.map((hump) => ({ x: hump.x, y: hump.y, r: hump.r * HUMP_SOLID })));
      }
    }
    // `state.realm` = { id, name, k (0 at its far edge to 1 in its heart) } while the boat is in or near a strange
    // place, else null. The light, the air and the glow are turned by `k`.
    function maintainRealm() {
      const boat = state.boat;
      let near = null;
      for (const zone of realmsOf(seed)) {
        const k = clamp((zone.r + zone.blend - distance(zone, boat)) / zone.blend, 0, 1);
        if (k > 0 && (!near || k > near.k)) near = { id: zone.id, name: zone.name, k };
      }
      state.realm = near;
    }

    // Only the graveyard worm opens the great eye under the skiff.
    function maintainGaze(dt) {
      const boat = state.boat, worm = state.worm;
      const id = worm?.stage === "stir" && state.wrecked <= 0 ? worm.id : null;
      const size = GAZE_SIZE[1];
      let gaze = state.gaze;
      if (id) {
        if (!gaze || gaze.id !== id) {
          gaze = state.gaze = { id, x: boat.x, y: boat.y, size, open: 0, look: [0, 0], closing: false };
          signal("gaze", "", { open: true, id, x: gaze.x, y: gaze.y, size });
        }
        gaze.closing = false;
        gaze.open = Math.min(1, gaze.open + dt / GAZE_OPEN);
        // It lies where it opened: the boat sails over it and away. Only the pupil turns.
      } else if (gaze) {
        if (!gaze.closing) { gaze.closing = true; signal("gaze", "", { open: false, id: gaze.id, x: gaze.x, y: gaze.y, size: gaze.size }); }
        gaze.open -= dt / GAZE_SHUT;
        if (gaze.open <= 0) { state.gaze = null; return; }
      } else return;
      // The pupil turns to the boat: all the way when the boat is a third of the eye's width from its middle.
      const dx = (boat.x - gaze.x) / (gaze.size * 0.33), dy = (boat.y - gaze.y) / (gaze.size * 0.33), far = Math.max(1, Math.hypot(dx, dy));
      gaze.look[0] = dx / far;
      gaze.look[1] = dy / far;
    }

    // ---- recruits: errands and the fleet --------------------------------------------------------------------------------
    // `state.allies` = [{ id, kind (a wanderer's kind, or a species), species (what is drawn), name, level, hp, maxHp,
    // skill, x, y, angle, v, size, act ("follow" | "attack" | "fetch" | "scout"), target (an entity or flotsam id) }].
    // `state.errand` = { id, stage ("offer" | "on"), from (entity id), kind ("fetch" | "escort" | "hunt" | "rescue"),
    // ally (the kind that will join), name, text, need, have, x?, y?, want? (a species, for a hunt), left (seconds),
    // reward: "ally" } or null. An offer rides with the hail (or with an animal seen in a net) and is taken with
    // `interact("errand", "take")`. One errand at a time. Allies are saved; an errand is not.
    function allySize(id) { const data = species[id]; return data.vessel || data.npc ? data.size : Math.min(150, Math.round(data.size * 0.8)); }
    function hasSkill(skill) { return Boolean(state.allies) && state.allies.some((one) => one.skill === skill); }
    // (A carrier in the fleet: every stack of things to use holds more.)
    function stackMost(row) { return row.max + (hasSkill("carry") ? ALLY_SKILLS.carry.stack : 0); }
    function carried(item) { return !item.errand && state.allies.some((one) => one.skill === "carry" && Math.hypot(one.x - item.x, one.y - item.y) < 34); }
    const errandSay = (stage, text, more) => signal("errand", text, { stage, errand: state.errand ? { ...state.errand } : null, x: state.boat.x, y: state.boat.y, ...more });
    const allySay = (stage, ally, text, more) => signal("ally", text, { stage, id: ally.id, kind: ally.kind, species: ally.species, name: ally.name, skill: ally.skill, hp: ally.hp, maxHp: ally.maxHp, x: ally.x, y: ally.y, ...more });
    // Open water for something an errand needs: `least` to `most` from a point, off every shore and out of port.
    function errandSpot(from, least, most) {
      let x = from.x, y = from.y;
      for (let k = 0; k < 14; k++) {
        const a = random() * TAU, d = least + random() * (most - least);
        x = from.x + Math.cos(a) * d; y = from.y + Math.sin(a) * d;
        if (distance({ x, y }, state.port) > 360 && !state.islands.some((island) => Math.hypot(island.x - x, island.y - y) < islandR(island) + 60) && !solidAt(x, y, 30)) break;
      }
      return { x, y };
    }
    // Who is in hail may have an errand to give as well (never the castaway, who wants only a port).
    function offerErrand(item) {
      return;
      const now = state.errand;
      if (now && (now.stage === "on" || now.kind === "rescue")) return;
      const row = item && ALLY_KINDS[item.npc];
      if (!item || !row || item.npc === "castaway" || item.asked || state.allies.length >= ALLY_MAX || state.wrecked > 0) { if (now) { state.errand = null; errandSay("gone", ""); } return; }
      if (now && now.from === item.id) return;
      const made = { id: "errand:" + item.id, stage: "offer", from: item.id, kind: row.errand, ally: item.npc, name: item.name, text: row.ask, need: 1, have: 0, left: ERRAND_SECONDS, reward: "ally" };
      if (row.errand === "hunt") {
        const want = askOf(item);
        Object.assign(made, { want, need: 2, text: "Land two " + species[want].name + " where I can watch, and I will fish in your wake instead of against you." });
      }
      state.errand = made;
      errandSay("offer", "");
    }
    function takeErrand() {
      const errand = state.errand;
      if (!errand || errand.stage !== "offer") return false;
      if (state.allies.length >= ALLY_MAX) return refuse("The fleet is full: " + ALLY_MAX + " sail with you already.", { full: true });
      const from = entities.get(errand.from);
      if (!from) return false;
      errand.stage = "on";
      if (errand.kind === "fetch") {
        // What was lost is adrift somewhere near: a bottle (the shrine's lamp) or a crate (the tinker's).
        const spot = errandSpot(from, 620, 900);
        state.flotsam.push({ id: "f" + flotsamId++, kind: errand.ally === "tinker" ? "crate" : "bottle", x: spot.x, y: spot.y, angle: random() * TAU, phase: random() * TAU, errand: errand.id });
        Object.assign(errand, { x: spot.x, y: spot.y, need: 2 });
      } else if (errand.kind === "escort") {
        const spot = errandSpot(from, 900, 1200);
        Object.assign(errand, { x: spot.x, y: spot.y, far: distance(from, spot), gx: from.x, gy: from.y });
      } else if (errand.kind === "rescue") errand.need = RESCUE_SECONDS;
      if (errand.kind !== "rescue") { from.waved = true; state.hail = null; }
      errandSay("take", errand.kind === "fetch" ? "It went that way. Bring it back." : errand.kind === "escort" ? "Lead on. I will keep to your wake." : errand.kind === "hunt" ? "Lines in. I am watching." : "Hold alongside and cut the net.");
      return true;
    }
    // Given up, failed or gone stale: who asked will not ask again until the boat has been away.
    function dropErrand(stage, text) {
      const errand = state.errand;
      if (!errand) return false;
      const from = entities.get(errand.from);
      if (from) { from.asked = true; from.snared = false; }
      state.flotsam = state.flotsam.filter((item) => item.errand !== errand.id);
      errandSay(stage, text);
      state.errand = null;
      return true;
    }
    function errandCatch(target) {
      const errand = state.errand;
      if (!errand || errand.stage !== "on" || errand.kind !== "hunt" || target.species !== errand.want) return;
      errand.have = Math.min(errand.need, errand.have + 1);
      if (errand.have < errand.need) errandSay("step", errand.have + " of " + errand.need);
    }
    function errandFound(item) {
      const errand = state.errand;
      if (!errand || errand.id !== item.errand) return;
      errand.have = 1;
      const from = entities.get(errand.from);
      if (from) { errand.x = from.x; errand.y = from.y; }
      errandSay("step", "You have it. Take it back to " + errand.name + ".");
    }
    function join(kind, id, name, x, y, angle) {
      const row = ALLY_KINDS[kind] || ALLY_KINDS.animal, level = state.level, maxHp = Math.max(20, Math.round(kitAt(level).hull * row.hull));
      const ally = { id: "ally-" + Math.floor(random() * 2176782336).toString(36), kind, species: id, name, level, hp: maxHp, maxHp, skill: row.skill, x, y, angle, v: 0, size: allySize(id), act: "follow", target: null,
        cool: 2, hitAt: 0, calm: 0 };
      state.allies.push(ally);
      allySay("join", ally, name + " joins the fleet \u00b7 " + ALLY_SKILLS[row.skill].name + ": " + ALLY_SKILLS[row.skill].text, { text: ALLY_SKILLS[row.skill].text, xp: gainXp(30 + state.level * 3) });
      return ally;
    }
    function finishErrand() {
      const errand = state.errand, from = entities.get(errand.from), boat = state.boat;
      const at = from || { x: boat.x - Math.cos(boat.angle) * 90, y: boat.y - Math.sin(boat.angle) * 90, angle: boat.angle };
      errand.have = errand.need;
      errandSay("done", "");
      state.errand = null;
      if (errand.kind === "rescue") join(from.species, from.species, ["Scarback", "Old Netted", "Tatter", "Grateful", "Halfline"][Math.floor(random() * 5)] + " the " + species[from.species].name, at.x, at.y, at.angle);
      else join(errand.ally, ALLY_KINDS[errand.ally].species, errand.name, at.x, at.y, at.angle || 0);
      if (from) { from.snared = false; mark(from); }
    }
    // Every step of the errand in hand.
    function maintainErrand(dt) {
      return;
      const boat = state.boat;
      let errand = state.errand;
      // Now and then, well out from home, an animal is found fast in a drifting net.
      if (!errand && state.time >= state.snareAt && state.allies.length < ALLY_MAX && state.wrecked <= 0 && !state.boss && !state.foe) {
        state.snareAt = state.time + 20;
        let pick = null, best = Infinity;
        for (const item of state.creatures) {
          const data = species[item.species];
          if (!item.visible || data.hostile || data.boss || data.vessel || data.npc || data.rare || data.legend || data.machine || item.npc || item.chief || item.mark || item.buried || data.size < 70 || data.size > 260) continue;
          const off = distance(item, boat);
          if (off < 260 || off > 800 || distance(item, state.port) < 900 || off >= best) continue;
          pick = item; best = off;
        }
        if (pick) {
          state.snareAt = state.time + SNARE_EVERY[0] + random() * (SNARE_EVERY[1] - SNARE_EVERY[0]);
          pick.snared = true;
          errand = state.errand = { id: "errand:" + pick.id, stage: "offer", from: pick.id, kind: "rescue", ally: pick.species, name: the(species[pick.species]), text: the(species[pick.species]) + " is fast in a drifting net. Come alongside and cut it loose.",
            need: RESCUE_SECONDS, have: 0, x: pick.x, y: pick.y, left: ERRAND_SECONDS, reward: "ally" };
          errandSay("offer", errand.text);
        }
      }
      if (!errand) return;
      const from = entities.get(errand.from), there = from && from.visible;
      if (errand.kind === "rescue") {
        if (!there) return void dropErrand("gone", "");
        // It cannot swim: it lies at the surface where the net holds it.
        from.x = errand.x; from.y = errand.y; from.v = 0; from.shown = 1; from.buried = 0; from.act = "cruise";
        errand.left -= dt;
        if (distance(from, boat) > 1500 || errand.left <= 0) return void dropErrand(errand.stage === "on" ? "fail" : "gone", errand.stage === "on" ? "The net took it under before you came." : "");
        if (errand.stage !== "on") return;
        const near = distance(from, boat) < from.size * 0.3 + 80 && Math.hypot(boat.vx, boat.vy) < 70;
        errand.have = clamp(errand.have + (near ? dt : -dt * 0.5), 0, errand.need);
        if (errand.have >= errand.need) finishErrand();
        return;
      }
      if (errand.stage !== "on") return;
      errand.left -= dt;
      if (errand.left <= 0) return void dropErrand("fail", errand.name + " has waited long enough.");
      if (state.allies.length >= ALLY_MAX) return void dropErrand("fail", "");
      if (errand.kind === "hunt") { if (errand.have >= errand.need) finishErrand(); return; }
      if (errand.kind === "fetch") {
        if (errand.have < 1) { if (!state.flotsam.some((item) => item.errand === errand.id)) dropErrand("fail", "It has drifted out of reach."); return; }
        if (there ? distance(from, boat) < NPC_REACH : distance(errand, boat) < NPC_REACH) finishErrand();
        return;
      }
      // An escort: it keeps to the boat's wake while the boat is in sight, and waits when it is not.
      if (!there) return void dropErrand("fail", errand.name + " lost sight of you.");
      const off = Math.hypot(boat.x - errand.gx, boat.y - errand.gy);
      if (off > 1400) return void dropErrand("fail", errand.name + " lost sight of you.");
      if (off < 520 && off > 70) {
        const step = Math.min(off - 70, 150 * dt), a = Math.atan2(boat.y - errand.gy, boat.x - errand.gx);
        errand.gx += Math.cos(a) * step; errand.gy += Math.sin(a) * step;
        for (const island of state.islands) { const dx = errand.gx - island.x, dy = errand.gy - island.y, d = Math.hypot(dx, dy) || 1, clear = islandR(island) + 24; if (d < clear) { errand.gx = island.x + dx / d * clear; errand.gy = island.y + dy / d * clear; } }
        from.angle = a;
      }
      from.x = errand.gx; from.y = errand.gy; from.v = 0;
      errand.have = clamp(1 - Math.hypot(errand.x - errand.gx, errand.y - errand.gy) / errand.far, 0, 0.99);
      if (Math.hypot(errand.x - errand.gx, errand.y - errand.gy) < 130) finishErrand();
    }
    function loseAlly(ally, why, text) {
      state.allies = state.allies.filter((one) => one !== ally);
      allySay("lost", ally, text, { why });
    }
    function loseFleet() {
      for (const ally of [...state.allies]) loseAlly(ally, "wreck", "");
      if (state.errand) dropErrand("fail", "");
    }
    function dismiss(id) {
      const ally = state.allies.find((one) => one.id === id);
      if (!ally) return false;
      loseAlly(ally, "dismissed", ally.name + " turns for other water.");
      return true;
    }
    // What a recruit may fight: a pirate that is not beaten or far beneath notice, a boss or chief in a fight.
    function allyFoe(ally, range) {
      let best = null, nearest = range;
      for (const item of state.creatures) {
        const data = species[item.species];
        if (!item.visible || item.spent) continue;
        if (!(data.hostile ? !item.routed && (item.alert || item.provoked || item.level - state.level > -THREAT_UNDER) : (data.boss || item.chief) && fighting(item) && !item.downed)) continue;
        const off = distance(item, ally);
        if (off < nearest) { best = item; nearest = off; }
      }
      return best;
    }
    function maintainAllies(dt) {
      maintainErrand(dt);
      const allies = state.allies;
      if (!allies.length) return;
      const boat = state.boat, cos = Math.cos(boat.angle), sin = Math.sin(boat.angle), way = Math.hypot(boat.vx, boat.vy), docked = atPort();
      let slot = 0;
      for (const ally of [...allies]) {
        const row = ALLY_KINDS[ally.kind] || ALLY_KINDS.animal, craft = ALLY_SKILLS[ally.skill], n = slot++;
        // Its station: each kind has its own place, and a second of a kind falls in behind the first.
        let tx = boat.x - cos * (row.back + n * 26) - sin * row.side, ty = boat.y - sin * (row.back + n * 26) + cos * row.side, most = Math.max(190, way * 1.15 + 70);
        ally.act = "follow";
        ally.cool = Math.max(0, ally.cool - dt);
        const foe = craft.range && (ally.skill === "shoot" || ally.skill === "ram") && state.wrecked <= 0 ? allyFoe(ally, craft.range) : null;
        ally.target = foe ? foe.id : null;
        if (foe && ally.skill === "shoot") {
          ally.act = "attack";
          if (ally.cool <= 0) {
            ally.cool = craft.every;
            const harm = Math.max(1, Math.round(kitAt(ally.level).dps * craft.harm));
            allySay("shot", ally, "", { tx: foe.x, ty: foe.y, target: foe.id, damage: harm });
            wound(foe, species[foe.species], harm, "assist");
          }
        } else if (foe && ally.skill === "ram") {
          if (ally.cool <= 0) {
            ally.act = "attack"; tx = foe.x; ty = foe.y; most = Math.max(most, 300);
            if (distance(ally, foe) < foe.size * 0.3 + ally.size * 0.3 + 14) {
              ally.cool = craft.every;
              const harm = Math.max(1, Math.round(kitAt(ally.level).dps * craft.harm));
              allySay("ram", ally, "", { tx: foe.x, ty: foe.y, target: foe.id, damage: harm });
              wound(foe, species[foe.species], harm, "assist");
            }
          }
        } else if (ally.skill === "carry" && state.wrecked <= 0) {
          let pick = null, best = craft.range;
          for (const item of state.flotsam) { if (item.errand || item.taken) continue; const off = distance(item, boat); if (off < best) { pick = item; best = off; } }
          if (pick) { ally.act = "fetch"; ally.target = pick.id; tx = pick.x; ty = pick.y; }
        } else if (ally.skill === "scout") {
          ally.act = "scout";
          if (ally.cool <= 0 && state.wrecked <= 0 && !docked) {
            ally.cool = craft.every;
            const place = chartFor(ally);
            if (place) {
              state.marks.push({ id: place.id, kind: place.kind, x: place.x, y: place.y, name: place.name });
              if (state.marks.length > 12) state.marks.shift();
              if (place.kind === "dig") { charted.add(place.id); const dig = state.digs.find((one) => one.id === place.id); if (dig) dig.marked = dig.found = true; }
              allySay("mark", ally, ally.name + " marks " + place.name + " on the chart.", { mark: { ...place } });
            }
          }
        } else if (ally.skill === "heal" && state.wrecked <= 0) {
          if (boat.hull > 0 && boat.hull < boat.maxHull) boat.hull = Math.min(boat.maxHull, boat.hull + boat.maxHull * craft.mend * dt);
          for (const other of allies) if (other !== ally && other.hp < other.maxHp) other.hp = Math.min(other.maxHp, other.hp + other.maxHp * craft.fleet * dt);
        }
        // A mark it has seen coming: if its place or itself is under it, it goes to the nearest water that is not.
        if (state.wrecked <= 0) for (const h of state.hazards) {
          if (h.landed || !(h.harm > 0) || h.shape === "ring") continue;
          const seen = ((h.wary ||= {})[ally.id] ??= random() < ALLY_WARY);
          if (!seen || !(inHazard(h, tx, ty) || inHazard(h, ally.x, ally.y))) continue;
          const ox = ally.x - h.x, oy = ally.y - h.y, off = Math.hypot(ox, oy) || 1;
          if (h.shape === "circle") { tx = h.x + ox / off * (h.radius + 50); ty = h.y + oy / off * (h.radius + 50); }
          else {
            // (A line or a cone: out to whichever side of it is nearer.)
            const ax = Math.cos(h.angle), ay = Math.sin(h.angle), along = Math.max(0, ox * ax + oy * ay), side = ox * ay - oy * ax >= 0 ? 1 : -1;
            const half = h.shape === "cone" ? along * Math.tan(Math.min(1.4, h.spread / 2)) : h.width / 2;
            tx = h.x + ax * along + ay * side * (half + 50); ty = h.y + ay * along - ax * side * (half + 50);
          }
          ally.act = "dodge";
          most = Math.max(most, 320);
          break;
        }
        // It goes to its place: fast when it is far, easing in, never through rock.
        const dx = tx - ally.x, dy = ty - ally.y, far = Math.hypot(dx, dy);
        if (far > 1500) { ally.x = tx; ally.y = ty; ally.v = 0; }
        else {
          // (Keeping station it matches the boat's own way, and closes what gap there is on top of that.)
          const lead = ally.act === "follow" || ally.act === "scout" ? way : 0, want = far < 8 ? lead : Math.min(most, lead + far * 1.8);
          ally.v += (want - ally.v) * (1 - Math.exp(-dt * 3));
          if (far > 4) {
            const aim = Math.atan2(dy, dx), turn = Math.atan2(Math.sin(aim - ally.angle), Math.cos(aim - ally.angle)), cap = 3.2 * dt;
            ally.angle += clamp(turn, -cap, cap);
            ally.x += Math.cos(ally.angle) * ally.v * dt;
            ally.y += Math.sin(ally.angle) * ally.v * dt;
          } else ally.angle += clamp(Math.atan2(Math.sin(boat.angle - ally.angle), Math.cos(boat.angle - ally.angle)), -dt, dt);
          for (const island of state.islands) {
            const ox = ally.x - island.x, oy = ally.y - island.y, d = Math.hypot(ox, oy) || 1, clear = islandR(island) + 18;
            if (d < clear) { ally.x = island.x + ox / d * clear; ally.y = island.y + oy / d * clear; }
          }
        }
        // Near an enemy it is hit now and then; a mark on the water that lands on it hurts it as it would the boat.
        let by = null, share = 0;
        if (state.wrecked <= 0) {
          for (const h of state.hazards) {
            if (!h.landed || h.t >= h.warn + h.live || !(h.harm > 0) || h.allies?.includes(ally.id) || state.time < (ally.mercy || 0) || !inHazard(h, ally.x, ally.y)) continue;
            (h.allies ||= []).push(ally.id);
            ally.mercy = state.time + ALLY_MERCY;
            // (A mark's harm is in hull points of the boat's: the same share of its own health, eased.)
            by = h.species; share = Math.max(share, h.harm / boat.maxHull * ALLY_MARK);
          }
          const threat = allyFoe(ally, 240);
          if (threat) {
            ally.calm = 0;
            // (A boss hurts it only with its marks; pirates and chiefs trade blows with it.)
            if (species[threat.species].boss) ally.hitAt = 0;
            else if (!ally.hitAt) ally.hitAt = state.time + ALLY_HIT[0] + random() * (ALLY_HIT[1] - ALLY_HIT[0]);
            else if (state.time >= ally.hitAt) {
              ally.hitAt = state.time + ALLY_HIT[0] + random() * (ALLY_HIT[1] - ALLY_HIT[0]);
              // (How hard depends on how far the enemy is above it, as for the boat; one that rams is hit harder.)
              by = by || threat.species;
              share = Math.max(share, ALLY_HARM * (craft.risk || 1) * clamp(1 + (( threat.level || species[threat.species].level || 1) - ally.level) * 0.12, 0.4, 2.5));
            }
          } else { ally.hitAt = 0; ally.calm += dt; }
        }
        if (share > 0) {
          ally.hp = Math.max(0, ally.hp - Math.max(1, Math.round(ally.maxHp * share)));
          if (ally.hp <= 0) { loseAlly(ally, "sunk", ally.name + " is lost."); continue; }
          allySay("hurt", ally, "", { by, amount: Math.round(ally.maxHp * share) });
        } else if ((ally.calm > ALLY_CALM || docked) && ally.hp < ally.maxHp) ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * (docked ? 0.2 : ALLY_MEND) * dt);
      }
    }

    function update(dt, axes = {}) {
      dt = clamp(Number(dt) || 0, 0, 0.12);
      // While the chests are up the sea waits: nothing moves and nothing can hurt the boat.
      if (state.spoils) stopSprint();
      if (!dt || state.spoils) return;
      // Only the breach clock advances during a rod catch. Harpoons still use the sea clock.
      if (state.reel) { maintainReel(dt); return; }
      state.time += dt;
      if (restock.size) for (const [id, at] of restock) {
        if (at > state.time) continue;
        restock.delete(id);
        const fish = entities.get(id);
        if (fish) {
          fish.x = fish.goalX = fish.baseX;
          fish.y = fish.goalY = fish.baseY;
          fish.shown = fish.alarm = 0;
        }
      }
      state.wrecked = Math.max(0, state.wrecked - dt);
      if (state.sinking && !state.wrecked) washUp();
      if (!state.wrecked) updateSailing(dt, axes);
      else stopSprint();
      refreshNeighborhood();
      maintainEncounters(dt);
      maintainAllies(dt);
      maintainWorm(dt);
      maintainRealm();
      maintainGaze(dt);
      settleSolids(dt);
      maintainHazards(dt);
      maintainShots(dt);
      maintainWeapon();
      maintainNet(dt);
      maintainIslands();
      maintainDigs(dt, Boolean(axes.dig));
      maintainSalvage(dt);
      maintainLine(dt);
      maintainHaul(dt, axes);
      maintainEvents(dt);
      maintainWeather(dt);
      const docked = atPort();
      if (docked && !state.nearPort) signal("dock", distance(state.boat, state.port) <= state.port.radius ? "Mosslight Mooring" : "A trader's landing. Trade, repair and build here.", { x: state.boat.x, y: state.boat.y });
      state.nearPort = docked;
      maintainCompanion(dt);
      maintainNpcs(dt);
      maintainItems(dt);
      maintainVariants();
      maintainSea(dt);
    }

    // Which sea the boat is in. Crossing into another says so, once.
    let seaIn = 0;
    function enterSea(announce) {
      const sea = atlas.seaAt(state.boat.x, state.boat.y);
      if (state.sea?.id === sea.id) return;
      state.sea = { id: sea.id, name: sea.name, ring: sea.ring, level: sea.level, theme: sea.theme };
      if (announce) signal("sea", sea.name, { id: sea.id, name: sea.name, ring: sea.ring, level: sea.level, theme: sea.theme, x: state.boat.x, y: state.boat.y });
    }
    function maintainSea(dt) {
      seaIn -= dt;
      if (seaIn > 0) return;
      seaIn = 0.25;
      enterSea(true);
    }
    // For the radar: the sea the point is in, and the lair and port of every sea a circle round it touches.
    function atlasNear(x, y, radius = 1500) {
      const lairs = [], ports = [], chiefs = [], trials = [], crews = [];
      for (const sea of atlas.touching(x, y, radius)) {
        // (A crew: who they are, where their base is, and whether it still stands.)
        if (sea.crew) crews.push({ ...sea.crew, sea: sea.id, broken: marks.has("broken:" + sea.crew.id), met: marks.has("met:" + sea.crew.id), seen: marks.has("seen:" + sea.crew.id) });
        if (sea.lair && LAIR_HOLDS.has(sea.lair.boss)) lairs.push({ x: sea.lair.x, y: sea.lair.y, boss: sea.lair.boss, kind: sea.lair.kind, level: BOSS_TIER[sea.lair.boss] === 3 ? sea.lair.level : Math.min(sea.lair.level, state.level + LEVEL_OVER.boss), slain: Boolean(state.slain[sea.lair.id]), sea: sea.id,
          sealed: Boolean(sea.trial) && ![0, 1].every((n) => stageDone(sea.trial.id, n)) });
        ports.push({ x: sea.port.x, y: sea.port.y, kind: sea.port.kind, sea: sea.id });
        if (sea.chief && !marks.has(sea.chief.id)) chiefs.push({ ...sea.chief, level: Math.min(sea.chief.level, state.level + LEVEL_OVER.alpha), sea: sea.id, threat: threatOf(Math.min(sea.chief.level, state.level + LEVEL_OVER.alpha), state.level) });
        if (sea.trial) trials.push({ id: sea.trial.id, name: sea.trial.name, x: sea.trial.x, y: sea.trial.y, sea: sea.id,
          stages: sea.trial.stages.map((stage, n) => ({ x: stage.x, y: stage.y, name: stage.name, level: Math.min(stage.level, state.level + LEVEL_OVER.alpha), cleared: stageDone(sea.trial.id, n) })) });
      }
      return { sea: atlas.seaAt(x, y), lairs, ports, chiefs, trials, crews, marks: state.marks };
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
        const stowed = looseItem(0.5);
        if (stowed) extra += " · " + itemById[stowed[0]].name;
        const got = lootList({ crowns, gained: extra.includes("glimmer") ? [[id, n], ["glimmer", 1]] : [[id, n]], item: stowed });
        signal("treasure", "A chest on the shore · +" + crowns + " crowns · +" + n + " " + materials[id].name.toLowerCase() + extra, { x: island.x, y: island.y, kind: "chest", from: "island", item: stowed, crowns, loot: lootPlain(got), label: lootLabel(got) });
      }
    }

    // ---- the net -------------------------------------------------------------------------------------------------
    // Small plain animals need no hook: anything a Reed Rod would hold, under about 70 across, and not rare.
    function netable(item) {
      const data = species[item.species];
      if (data.rare || data.boss || data.hostile || data.legend || data.vessel || data.machine || item.chief || item.mark || item.radiant || item.stalker) return false;
      // The old rule (small plain animals) still holds; and anything three levels under the boat goes in without a fight.
      return (data.requiredRod === 1 && item.size < 70) || ((item.level || data.level || 1) <= state.level - 3 && item.size < 120 && !heavy(data));
    }

    // ---- the great frogs ----------------------------------------------------------------------------------------
    // Frogs as big as a boat sit on pads in the lily waters. They hop; the bold ones leap over the boat or come down
    // on it, and some lash with the tongue. Irons wear one down; a small or spent one goes in the net.
    const FROG_WATERS = { marsh: 1, mangrove: 1 };   // the lily waters only: shallow, and nowhere a frog could surprise you in the deep
    let frogAt_ = 4, frogId = 0, frogMet = false, frogHurtAt = -9;
    // However many there are, the hull only takes one of their blows every few seconds.
    const frogHurt = (amount, cry) => { if (state.time - frogHurtAt < 5) return; const bump = Math.min(amount, Math.floor(state.boat.hull - state.boat.maxHull / 3)); if (bump > 0) { frogHurtAt = state.time; damage(bump, null, cry, "ram"); } };
    const frogNetable = (frog) => frog.size < 38 || frog.hp <= 1;
    const frogNear = (x, y, slack) => state.frogs.find((frog) => frog.mood !== "caught" && Math.hypot(frog.x - x, frog.y - y) < frog.size * 0.5 + slack);
    const frogRoom = (x, y) => FROG_WATERS[eggWater(x, y)] && !solidAt(x, y, 40) && !state.islands.some((i) => Math.hypot(i.x - x, i.y - y) < i.size * 0.5 + 50);
    function frogSpawn(x, y) {
      const seed = Math.floor(random() * 4294967296), size = Math.round(24 + random() * random() * 20), fancy = random() < 0.18;
      const r = random(), temper = r < 0.12 ? "shy" : r < 0.3 ? "hopper" : "hunter";
      const breed = frogBreedOf(seed), maxHp = FROG_BREEDS[breed].hp;
      const frog = { id: "frog" + ++frogId, breed, seed, size, fancy, temper, hp: maxHp, maxHp, x, y, z: 0, heading: random() * TAU, mood: "sit", t: 1.5 + random() * 2, dur: 1, from: [x, y], to: [x, y], arc: 0, threat: false, struck: 0 };
      state.frogs.push(frog);
      if (!frogMet) { frogMet = true; signal("notice", "Someone small and round is sitting on the lily pads", { x, y }); }
      return frog;
    }
    function frogCrouch(frog, tx, ty, threat, arc) {
      frog.mood = "crouch"; frog.t = frog.dur = threat ? 0.8 : 0.45;
      frog.from = [frog.x, frog.y]; frog.to = [tx, ty]; frog.threat = threat; frog.arc = arc; frog.ninja = threat ? 1 : 0;
      frog.heading = Math.atan2(ty - frog.y, tx - frog.x);
    }
    // The push of one stroke: quick on the kick, coasting on the glide, slowest while the legs come back up.
    const frogSurge = c => c < .23 ? .3 + .7 * Math.sin(c / .23 * Math.PI / 2) : c < .55 ? 1 - .55 * (c - .23) / .32 : .45 - .3 * Math.sin((c - .55) / .45 * Math.PI / 2);
    // Off through the water. Unhurried it paddles one leg after the other; hurried it kicks with both and dives.
    function frogSwim(frog, x, y, haste) {
      frog.mood = "swim"; frog.to = [x, y]; frog.from = [frog.x, frog.y]; frog.stroke = 0; frog.haste = haste ? 1 : 0; frog.still = 0; frog.threat = false; frog.z = 0;
      frog.t = frog.dur = 9;
    }
    // Somewhere to paddle to, away from (or merely near) where it is.
    function frogWander(frog, near, far, away) {
      for (let k = 0; k < 6; k++) {
        const a = away === undefined ? random() * TAU : away + (random() - 0.5) * 1.6, d = near + random() * (far - near), x = frog.x + Math.cos(a) * d, y = frog.y + Math.sin(a) * d;
        if (frogRoom(x, y)) return [x, y];
      }
      return null;
    }
    function frogPaddle(frog, dt) {
      if (frog.still) {
        if (frog.t <= 0) { frog.still = 0; frog.mood = "leap"; frog.t = frog.dur = 0.55; frog.from = [frog.x, frog.y]; frog.to = [frog.x, frog.y]; frog.arc = 34; }
        return;
      }
      const dx = frog.to[0] - frog.x, dy = frog.to[1] - frog.y, left = Math.hypot(dx, dy);
      frog.stroke = (frog.stroke + dt / (frog.haste ? 0.72 : 1.25)) % 1;
      const turn = Math.atan2(dy, dx) - frog.heading;
      frog.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 5);
      const speed = (frog.haste ? 230 : 75) * frogSurge(frog.stroke);
      const x = frog.x + Math.cos(frog.heading) * speed * dt, y = frog.y + Math.sin(frog.heading) * speed * dt;
      // Arrived (or run out of water, or of patience): it hangs there with its eyes out, then climbs onto a pad.
      if (left < 20 || frog.t <= 0 || solidAt(x, y, 20)) { frog.still = 1; frog.t = frog.dur = 1.2 + random() * 2.4; return; }
      frog.x = x; frog.y = y;
    }
    function frogChoose(frog) {
      const boat = state.boat, dx = boat.x - frog.x, dy = boat.y - frog.y, far = Math.hypot(dx, dy) || 1;
      const keen = frog.temper !== "shy" && !state.sinking && state.wrecked <= 0 && FROG_WATERS[eggWater(boat.x, boat.y)];
      const gun = FROG_BREEDS[frog.breed].shot;
      if (gun && keen) {
        // The army stays back and shoots. Never more than two things in the air at once.
        if (far > 110 && far < 430) {
          if (!(state.time < frog.reload) && state.frogShots.filter((s) => !s.pal).length < 2) { frog.mood = "aim"; frog.t = frog.dur = 0.95; frog.heading = Math.atan2(dy, dx); return; }
          frog.t = 0.4; return;
        }
        if (far >= 430 && far < 700) { const x = frog.x + dx / far * 190, y = frog.y + dy / far * 190; if (frogRoom(x, y)) return frogCrouch(frog, x, y, false, 45 + frog.size * 0.6); }
      }
      if (!gun && far < 430 && keen && !(state.time < frog.cool)) {
        if (far > 140 && !(state.time < frog.reload) && state.frogShots.filter((s) => !s.pal).length < 2 && random() < 0.35) { frog.mood = "aim"; frog.t = frog.dur = 0.6; frog.heading = Math.atan2(dy, dx); return; }
        if (far > 230 && random() < 0.4) { const x = frog.x + dx / far * (far - 190), y = frog.y + dy / far * (far - 190); if (frogRoom(x, y)) return frogSwim(frog, x, y, false); }
        if (far < 160 && random() < 0.4) { frog.mood = "gape"; frog.t = frog.dur = 0.7; frog.heading = Math.atan2(dy, dx); frog.threat = true; return; }
        // Onto the boat, or clean over it to the other side; never onto a shore or out of the lily water.
        const hunts = frog.temper === "hunter", tx = boat.x + (hunts ? boat.vx * 0.6 : dx / far * 150), ty = boat.y + (hunts ? boat.vy * 0.6 : dy / far * 150);
        if (frogRoom(tx, ty)) return frogCrouch(frog, tx, ty, true, (hunts ? 90 : 150) + frog.size);
      }
      const away = far < (gun ? 130 : 330) ? Math.atan2(-dy, -dx) : null;
      // Half the time it gets about by water rather than hopping; a keen one may paddle closer before it lunges.
      if (random() < 0.5) { const to = frogWander(frog, 110, 260, away === null ? undefined : away); if (to) return frogSwim(frog, to[0], to[1], away !== null); }
      for (let k = 0; k < 8; k++) {
        const a = away === null ? random() * TAU : away + (random() - 0.5) * (0.8 + k * 0.4), d = 90 + random() * 130;
        const x = frog.x + Math.cos(a) * d, y = frog.y + Math.sin(a) * d;
        if (frogRoom(x, y)) return frogCrouch(frog, x, y, false, 45 + frog.size * 0.6);
      }
      frog.t = 1;
    }
    function frogLand(frog) {
      const boat = state.boat;
      signal("frog", "", { stage: "land", id: frog.id, x: frog.x, y: frog.y, size: frog.size });
      if (frog.threat && !state.sinking && state.wrecked <= 0 && Math.hypot(boat.x - frog.x, boat.y - frog.y) < frog.size * 0.45 + 34 && !state.frogs.some((o) => o !== frog && (o.mood === "board" || o.mood === "strike" || o.mood === "ride"))) {
        // It is aboard, and makes itself at home before it squares up.
        frog.mood = "ride"; frog.ninja = 0; frog.t = frog.dur = 1.6 + random() * 2; frog.move = random() < 0.5 ? "chop" : "kick"; frog.seat = random() < 0.65 ? 1 : -1;
        frogRide(frog);
        signal("frog", "", { stage: "board", id: frog.id, x: frog.x, y: frog.y, size: frog.size });
        signal("notice", "A frog has sat down on your boat. Click it off", { x: frog.x, y: frog.y });
        return;
      }
      // Knocked off the boat, or short of it: into the water, and it swims for it.
      const dunked = frog.threat || state.time - frog.spun < 1.2;
      if (dunked ) {
        const to = frogWander(frog, 130, 240, Math.atan2(frog.y - boat.y, frog.x - boat.x));
        if (to) return frogSwim(frog, to[0], to[1], true);
      }
      frog.t = 1.4 + random() * (frog.temper === "shy" ? 3 : 1.8);
      frog.mood = "sit"; frog.threat = false;
    }
    // Standing on the boat, fore or aft, facing whoever is sculling.
    function frogRide(frog) {
      const boat = state.boat, along = frog.seat > 0 ? 24 : -26;
      frog.x = boat.x + Math.cos(boat.angle) * along; frog.y = boat.y + Math.sin(boat.angle) * along; frog.z = 17;
      frog.heading = boat.angle + (frog.seat > 0 ? Math.PI : 0);
    }
    // Knocked, thrown or bitten off the deck: it tumbles back into the water and sulks a while.
    function frogShoo(frog, by) {
      const boat = state.boat, away = Math.atan2(frog.y - boat.y, frog.x - boat.x) + (random() - 0.5);
      let to = [frog.x, frog.y];
      for (let k = 0; k < 8; k++) { const a = away + k * 0.8, x = boat.x + Math.cos(a) * 150, y = boat.y + Math.sin(a) * 150; if (frogRoom(x, y)) { to = [x, y]; break; } }
      frog.mood = "leap"; frog.t = frog.dur = 0.8; frog.from = [frog.x, frog.y]; frog.to = to; frog.arc = 80; frog.threat = false; frog.spun = state.time; frog.cool = state.time + 9;
      signal("frog", "", { stage: "bonk", id: frog.id, x: frog.x, y: frog.y, size: frog.size });
      if (by !== "you") return;
      signal("notice", "Off you go!", { x: frog.x, y: frog.y });
    }
    function frogJoins(frog) {
      if (state.friends.length + state.pets.length >= PAL_SLOTS) return false;
      const pet = frogPet(frog);
      if (!pet || state.pets.some((one) => one.id === pet.id)) return false;
      state.pets.push(pet);
      const first = !state.companion;
      if (first) { state.companion = "pet:" + pet.id; syncHull(); signal("companion", "", { species: pet.boss, pet, id: state.companion, x: frog.x, y: frog.y }); }
      signal("notice", pet.name + " (" + FROG_BREEDS[frog.breed].school + ") bows and joins you" + (first ? "" : " · right mouse to pick pals"), { x: frog.x, y: frog.y, loot: true });
      return true;
    }
    // Any click near a frog on the deck is a swat at it, whatever is in hand.
    function shooBoarder(x, y) {
      // A grenade can be batted back at whoever threw it.
      const bomb = state.frogShots.find((s) => (s.kind === "grenade" || s.kind === "shuriken") && !s.pal && !s.back && Math.hypot(s.x - x, s.y - y) < 70 && Math.hypot(s.x - state.boat.x, s.y - state.boat.y) < 170);
      if (bomb) { swatBack(bomb); signal("notice", "Return to sender!", { x: bomb.x, y: bomb.y }); return true; }
      const frog = state.frogs.find((one) => (one.mood === "board" || one.mood === "strike" || one.mood === "ride") && Math.hypot(one.x - x, one.y - y) < 70);
      if (!frog) return false;
      frogShoo(frog, "you");
      return true;
    }
    // Slippery things: one try in ten holds. The rest of the time it springs clear and the chase is on again.
    const FROG_CATCH = 0.1;
    function frogTry(frog, how) {
      if (random() < FROG_CATCH) return frogCatch(frog, how);
      const boat = state.boat, away = Math.atan2(frog.y - boat.y, frog.x - boat.x) + (random() - 0.5) * 1.2;
      let to = [frog.x, frog.y];
      for (let k = 0; k < 8; k++) {
        const a = away + (k % 2 ? 1 : -1) * k * 0.35, far = 190 + random() * 130, x = frog.x + Math.cos(a) * far, y = frog.y + Math.sin(a) * far;
        if (frogRoom(x, y)) { to = [x, y]; break; }
      }
      Object.assign(frog, { hp: frog.maxHp, temper: "shy", threat: false, mood: "leap", t: 0.75, dur: 0.75, from: [frog.x, frog.y], to, arc: 95 });
      signal("frog", "", { stage: "leap", id: frog.id, x: frog.x, y: frog.y, size: frog.size });
      signal("notice", "It slipped free! Get after it", { x: frog.x, y: frog.y });
    }
    // Easy to kill, hard to keep.
    function frogDies(frog) {
      const at = state.frogs.indexOf(frog);
      if (at < 0) return;
      state.frogs.splice(at, 1);
      const crowns = Math.round(frog.size / 2);
      state.credits += crowns;
      signal("frog", "", { stage: "land", id: frog.id, x: frog.x, y: frog.y, size: frog.size });
      signal("notice", "Down it goes · +" + crowns + " crowns", { x: frog.x, y: frog.y, loot: true });
    }
    // Beat the village's boss and they send one of their own with you. The rarer the breed, the longer the odds.
    const FROG_RARITY = { legendary: ["elder"], epic: ["sensei", "oldshell", "nightjar"], rare: ["ronin", "shadow", "inked", "gunslinger", "scald"] };
    function frogGift() {
      const roll = random(), rarity = roll < 0.01 ? "legendary" : roll < 0.06 ? "epic" : roll < 0.31 ? "rare" : "common";
      const named = Object.values(FROG_RARITY).flat(), pool = FROG_RARITY[rarity] || Object.keys(FROG_BREEDS).filter((id) => !named.includes(id));
      const breed = pool[Math.floor(random() * pool.length)], frog = { breed, seed: Math.floor(random() * 4294967296), size: 30, fancy: rarity !== "common" };
      const joined = frogJoins(frog);
      signal("frogcaught", "", { x: state.boat.x, y: state.boat.y, frog, name: FROG_BREEDS[breed].name, school: FROG_BREEDS[breed].school, rarity, joined });
    }
    function frogCatch(frog, how) {
      frog.mood = "caught"; frog.t = frog.dur = 1.5; frog.from = [frog.x, frog.y]; frog.threat = false; frog.how = how;
      signal("frog", "", { stage: "caught", id: frog.id, x: frog.x, y: frog.y, size: frog.size });
    }
    function frogPay(frog) {
      const crowns = Math.round(frog.size * (frog.fancy ? 3.5 : 2)), scale = Math.round(frog.size / 4), fiber = Math.round(frog.size / 5);
      state.credits += crowns; state.materials.scale += scale; state.materials.fiber += fiber;
      if (frog.fancy && random() < 0.3) state.materials.glimmer += 1;
      state.frogsCaught = (state.frogsCaught || 0) + 1;
      gainXp(xpFor(12 + Math.round(frog.size * .7), 8));
      // One that was that hard to catch stays, if there is room for it.
      const joined = frogJoins(frog);
      signal("frogcaught", "", { x: state.boat.x, y: state.boat.y, frog: { breed: frog.breed, seed: frog.seed, size: frog.size, fancy: frog.fancy }, name: FROG_BREEDS[frog.breed].name || frog.breed,
        school: FROG_BREEDS[frog.breed].school, joined, crowns, scale, fiber });
      if (joined) return;
      signal("notice", (frog.fancy ? "A very fancy frog aboard" : "One round frog aboard") + " · +" + crowns + " crowns · +" + scale + " scales · +" + fiber + " fiber", { x: frog.x, y: frog.y, loot: true });
    }
    // An iron into one: two if it is caught in the air.
    function frogIron(frog) {
      const air = frog.mood === "leap" && frog.z > 18;
      frog.hp = Math.max(0, frog.hp - (air ? 2 : 1));
      frog.struck = state.time;
      signal("strike", "", { kind: "iron", shape: "iron", x: frog.x, y: frog.y, fromX: state.boat.x, fromY: state.boat.y, damage: 1, hp: frog.hp, crit: air, against: false, miss: false });
      if (air) signal("notice", "Out of the air!", { x: frog.x, y: frog.y });
      if (frog.hp <= 0) return frogDies(frog);
      // It takes that badly.
      if (frog.mood !== "leap") { frog.temper = frog.temper === "shy" ? "shy" : "hunter"; frog.mood = "sit"; frog.t = 0.35; }
    }
    function frogsNetted(cast) {
      for (const frog of state.frogs) {
        if (frog.mood === "caught" || frog.z > 30 || Math.hypot(frog.x - cast.x, frog.y - cast.y) > cast.radius + frog.size * 0.4) continue;
        frogTry(frog, "net");   // the net is the only way to take one alive
      }
    }
    function maintainFrogs(dt) {
      const boat = state.boat;
      frogAt_ -= dt;
      // In their own village they are everywhere, whatever your level, and very keen to show you their technique.
      const atHome = state.realm?.id === "frogs" && state.realm.k > 0.5;
      if (atHome && frogAt_ > 1.5) frogAt_ = 1.5;
      if (atHome && frogAt_ <= 0 && !state.boss && !state.haul && !state.sinking) {
        frogAt_ = 1.1;
        if (state.frogs.length < 8) for (let k = 0; k < 8; k++) {
          const a = random() * TAU, r = 130 + random() * 340, x = boat.x + Math.cos(a) * r, y = boat.y + Math.sin(a) * r;
          if (!frogRoom(x, y)) continue;
          frogSpawn(x, y);
          break;
        }
      }
      if (!atHome && frogAt_ <= 0) {
        frogAt_ = 15 + random() * 18;
        if (state.level >= NET_LEVEL && state.frogs.length < 3 && !state.boss && !state.haul && !state.sinking && distance(boat, state.port) > 420) {
          for (let k = 0; k < 8; k++) {
            const a = random() * TAU, r = 340 + random() * 260, x = boat.x + Math.cos(a) * r, y = boat.y + Math.sin(a) * r;
            if (!frogRoom(x, y) || random() > FROG_WATERS[eggWater(x, y)]) continue;
            frogSpawn(x, y);
            break;
          }
        }
      }
      for (const frog of [...state.frogs]) {
        frog.t -= dt;
        // A shot does not kill a frog. It does knock it head over heels.
        const hit = frog.mood !== "caught" && frog.z < 60 && state.shots.find((shot) => !shot.enemy && shot.bonked !== frog.id && Math.hypot(shot.x - frog.x, shot.y - frog.y) < frog.size * 0.42 + 6);
        if (hit) { hit.bonked = frog.id; frogDies(frog); continue; }
        if (frog.hp < frog.maxHp && frog.mood !== "caught" && state.time - frog.struck > 14) { frog.hp = frog.maxHp; signal("notice", "It shook the irons out", { x: frog.x, y: frog.y }); }
        if (frog.mood === "ride") {
          if (state.sinking || state.wrecked > 0) frogShoo(frog);
          else { frogRide(frog); if (frog.t <= 0) { frog.mood = "board"; frog.t = frog.dur = 1; } }
        }
        else if (frog.mood === "board" || frog.mood === "strike") {
          if (state.sinking || state.wrecked > 0) frogShoo(frog);
          else {
            frogRide(frog);
            if (frog.t <= 0 && frog.mood === "board") {
              frog.mood = "strike"; frog.t = frog.dur = 0.5;
              // A nuisance, not a killer: it never takes a hull under a third.
              frogHurt(Math.round(boat.maxHull * 0.03) + 1, frog.move === "kick" ? "Kung fu kick!" : FROG_BREEDS[frog.breed].cry);
              boat.vx -= Math.cos(boat.angle) * frog.seat * 90; boat.vy -= Math.sin(boat.angle) * frog.seat * 90;
              signal("frog", "", { stage: "strike", id: frog.id, x: frog.x, y: frog.y, size: frog.size, move: frog.move });
            } else if (frog.t <= 0) frogShoo(frog);
          }
        }
        else if (frog.mood === "aim") {
          frog.heading = Math.atan2(boat.y - frog.y, boat.x - frog.x);
          if (frog.t <= 0) { frog.mood = "fire"; frog.t = frog.dur = 0.45; frogShoot(frog, FROG_BREEDS[frog.breed].shot || "shuriken", { x: boat.x + boat.vx * 0.45, y: boat.y + boat.vy * 0.45 }); }
        }
        else if (frog.mood === "fire") { if (frog.t <= 0) { frog.mood = "sit"; frog.t = 0.8; frog.reload = state.time + 3.5 + random() * 3.5; } }
        else if (frog.mood === "swim") frogPaddle(frog, dt);
        else if (frog.mood === "sit") { if (frog.t <= 0) frogChoose(frog); }
        else if (frog.mood === "crouch") { if (frog.t <= 0) { frog.mood = "leap"; frog.t = frog.dur = 0.7 + Math.hypot(frog.to[0] - frog.x, frog.to[1] - frog.y) / 650; signal("frog", "", { stage: "leap", id: frog.id, x: frog.x, y: frog.y, size: frog.size }); } }
        else if (frog.mood === "leap") {
          const k = clamp(1 - frog.t / frog.dur, 0, 1);
          frog.x = frog.from[0] + (frog.to[0] - frog.from[0]) * k; frog.y = frog.from[1] + (frog.to[1] - frog.from[1]) * k;
          frog.z = Math.sin(Math.PI * k) * frog.arc;
          if (k >= 1) { frog.z = 0; frogLand(frog); }
        } else if (frog.mood === "gape") {
          if (frog.t <= 0) {
            frog.mood = "lash"; frog.t = frog.dur = 0.3;
            const dx = boat.x - frog.x, dy = boat.y - frog.y, off = Math.atan2(dy, dx) - frog.heading;
            frog.reach = Math.min(170, Math.hypot(dx, dy));
            if (Math.hypot(dx, dy) < 170 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.45) frogHurt(Math.round(boat.maxHull * 0.01) + 1, "A little tongue went thwap on the boat");
          }
        } else if (frog.mood === "lash") { if (frog.t <= 0) { frog.mood = "sit"; frog.threat = false; frog.t = 1.6; } }
        else if (frog.mood === "caught") {
          const k = clamp(1 - frog.t / frog.dur, 0, 1), e = k * k;
          frog.x = frog.from[0] + (boat.x - frog.from[0]) * e; frog.y = frog.from[1] + (boat.y - frog.from[1]) * e;
          frog.z = Math.sin(Math.PI * k) * 40;
          if (k >= 1) { state.frogs.splice(state.frogs.indexOf(frog), 1); frogPay(frog); continue; }
        }
        if (frog.mood !== "caught" && distance(frog, boat) > 1100) state.frogs.splice(state.frogs.indexOf(frog), 1);
      }
      maintainFrogShots(dt);
    }
    // ---- what the frogs send over --------------------------------------------------------------------------------
    let frogShotId = 0;
    function frogShoot(frog, kind, at, more) {
      const rule = FROG_SHOTS[kind], far = Math.hypot(at.x - frog.x, at.y - frog.y);
      const dur = rule.time || Math.max(0.15, far / rule.speed);
      state.frogShots.push({ id: "shot" + ++frogShotId, kind, from: frog.id, x: frog.x, y: frog.y, z: 22 + (frog.z || 0), sx: frog.x, sy: frog.y, sz: 22 + (frog.z || 0), tx: at.x, ty: at.y, t: 0, dur, arc: rule.arc, ...more });
      signal("frog", "", { stage: "shoot", kind, id: frog.id, x: frog.x, y: frog.y, size: frog.size });
    }
    function swatBack(shot) {
      const who = state.frogs.find((one) => one.id === shot.from);
      Object.assign(shot, { back: true, sx: shot.x, sy: shot.y, sz: shot.z, tx: who ? who.x : shot.sx, ty: who ? who.y : shot.sy, t: 0, dur: 0.6, arc: 70 });
    }
    function frogShotLands(shot) {
      const rule = FROG_SHOTS[shot.kind], boat = state.boat;
      if (shot.kind === "grenade") signal("frog", "", { stage: "boom", x: shot.tx, y: shot.ty, size: 40 });
      if (shot.back || shot.pal) {
        for (const frog of state.frogs) {
          if (frog.mood === "caught" || frog.mood === "board" || frog.mood === "strike" || Math.hypot(frog.x - shot.tx, frog.y - shot.ty) > rule.radius + frog.size * 0.4) continue;
          const a = Math.atan2(frog.y - boat.y, frog.x - boat.x);
          Object.assign(frog, { mood: "leap", dur: 0.8, t: 0.8, from: [frog.x, frog.y], to: [frog.x + Math.cos(a) * 90, frog.y + Math.sin(a) * 90], arc: 80, threat: false, spun: state.time, cool: state.time + 6, reload: state.time + 6 });
          signal("frog", "", { stage: "bonk", id: frog.id, x: frog.x, y: frog.y, size: frog.size });
        }
        const foe = shot.foe && entities.get(shot.foe);
        if (foe && foe.visible && foe.hp > 0) wound(foe, species[foe.species], shot.harm, "assist");
      } else if (!state.sinking && state.wrecked <= 0 && Math.hypot(boat.x - shot.tx, boat.y - shot.ty) < rule.radius + 26) {
        const who = state.frogs.find((one) => one.id === shot.from);
        frogHurt(Math.round(boat.maxHull * rule.hurt) + 1, who ? FROG_BREEDS[who.breed].cry : "Frog fire!");
      }
    }
    function maintainFrogShots(dt) {
      for (const shot of [...state.frogShots]) {
        shot.t += dt;
        const k = clamp(shot.t / shot.dur, 0, 1);
        shot.x = shot.sx + (shot.tx - shot.sx) * k; shot.y = shot.sy + (shot.ty - shot.sy) * k;
        shot.z = shot.sz * (1 - k) + 10 * k + Math.sin(Math.PI * k) * shot.arc;
        if (k >= 1) { state.frogShots.splice(state.frogShots.indexOf(shot), 1); frogShotLands(shot); }
      }
    }
    // ---- your finja (the frog pal): swims beside the boat, climbs aboard only to rest when she lies still ----------------
    function frogPalStep(pet, dt) {
      const boat = state.boat, cos = Math.cos(boat.angle), sin = Math.sin(boat.angle);
      const speed = Math.hypot(boat.vx || 0, boat.vy || 0);
      const beside = [boat.x - cos * 6 - sin * 52, boat.y - sin * 6 + cos * 52];   // its place in the water, off the starboard side
      const seat = [boat.x - cos * 5, boat.y - sin * 5];                            // the open deck amidships, where it rests
      let me = state.frogPal;
      if (!me || me.petId !== pet.id) me = state.frogPal = { id: "frogpal-" + pet.id, petId: pet.id, breed: pet.frog.breed, seed: pet.frog.seed, size: pet.frog.size, fancy: pet.frog.fancy, pal: 1, hp: 2, maxHp: 2, x: beside[0], y: beside[1], z: 0, heading: boat.angle, mood: "swim", stroke: 0, haste: 0, still: 0, t: 0.6, dur: 1, from: beside, to: beside, job: null, ready: 0, idle: 0 };
      const gun = FROG_BREEDS[me.breed].shot;
      me.t -= dt;
      me.idle = speed < 14 ? me.idle + dt : 0;
      const sunk = state.wrecked > 0 || state.sinking;
      const look = (to) => { me.heading = Math.atan2(to.y - me.y, to.x - me.x); };
      const act = (mood, time) => { me.mood = mood; me.t = me.dur = time; };
      const hop = (to, time, arc, board) => { act("leap", time); me.from = [me.x, me.y]; me.z0 = me.z; me.to = to; me.arc = arc; me.boarding = !!board; me.aboard = false; me.heading = Math.atan2(to[1] - me.y, to[0] - me.x); };
      const sit = () => { me.x = seat[0]; me.y = seat[1]; me.z = 11; };
      // A threat it can answer from where it is.
      const answer = () => {
        if (state.time < me.ready || sunk) return false;
        const boarder = state.frogs.find((one) => (one.mood === "board" && one.t < one.dur - 0.25) || (one.mood === "ride" && one.t < one.dur - 0.7));
        const bomb = state.frogShots.find((s) => (s.kind === "grenade" || s.kind === "shuriken") && !s.pal && !s.back && s.t > s.dur * 0.45 && Math.hypot(s.x - boat.x, s.y - boat.y) < 110);
        const rival = state.frogs.find((one) => (one.mood === "aim" || one.mood === "fire" || (one.mood === "leap" && one.threat)) && distance(one, boat) < 420);
        let foe = state.boss?.stage === "fight" ? entities.get(state.boss.id) : state.foe ? entities.get(state.foe.id) : null;
        if (!foe) foe = state.creatures.find((item) => item.visible && !item.spent && item.hp > 0 && ((item.stalker && item.stalker.phase !== "lurk") || (species[item.species].hostile && item.alert && !item.sealed && item.size < 200)) && distance(item, boat) < 280);
        if (boarder) { look(boarder); frogShoo(boarder, "pal"); act("strike", 0.45); me.ready = state.time + 1.2; signal("notice", pet.name + " knocks it off!", { x: me.x, y: me.y }); return true; }
        if (bomb) { look(bomb); swatBack(bomb); act("strike", 0.45); me.ready = state.time + 1.6; signal("notice", pet.name + " bats it back!", { x: me.x, y: me.y }); return true; }
        const at = rival || foe;
        if (!at || (!gun && distance(at, boat) >= 300)) return false;
        me.job = rival ? { frog: rival.id } : { foe: foe.id };
        me.ready = state.time + 2.6;
        // It never fights from thin air: off the boat it jumps to a lily pad and does its work from there. A shooter
        // takes a pad a short hop towards the foe; a blade takes one right beside it.
        const dx = at.x - me.x, dy = at.y - me.y, far = Math.hypot(dx, dy) || 1;
        const stop = gun ? Math.min(52, far * 0.4) : Math.max(0, far - ((at.size || 30) * 0.42 + me.size * 0.55));
        if (gun && me.aboard) { look(at); act("aim", 0.55); return true; }
        hop([me.x + dx / far * stop, me.y + dy / far * stop], 0.45, 46);
        me.pad = me.to;
        return true;
      };
      const paddle = () => {
        me.mood = "swim"; me.aboard = false; me.z = 0; me.pad = null;
        const dx = beside[0] - me.x, dy = beside[1] - me.y, far = Math.hypot(dx, dy);
        if (far > 900) { me.x = beside[0]; me.y = beside[1]; return; }
        const pace = Math.min(speed * 1.1 + far * 2.4, 620), step = Math.min(far, pace * dt);
        if (far > 0.5) { me.x += dx / far * step; me.y += dy / far * step; }
        me.still = far < 9 && speed < 14 ? 1 : 0;
        me.haste = speed > 90 || far > 110 ? 1 : 0;
        me.stroke = (me.stroke + dt / (me.haste ? 0.72 : 1.25)) % 1;
        me.heading = far > 24 ? Math.atan2(dy, dx) : boat.angle;
      };
      // Knocked out, it goes under and is not seen again for five minutes; then it surfaces as good as new.
      const FROG_HEALTH = 6, FROG_REVIVE = 300000;
      if (pet.reviveAt) {
        if (Date.now() < pet.reviveAt) {
          if (me.mood !== "dive") { me.mood = "dive"; me.dove = 0; me.aboard = false; me.job = null; me.pad = null; }
          me.dove = (me.dove || 0) + dt;
          me.z = -Math.min(60, me.dove * 45);
          me.gone = me.dove > 1.4;
          return;
        }
        delete pet.reviveAt;
        me.health = FROG_HEALTH; me.gone = false; me.z = 0; me.mood = "swim"; me.x = beside[0]; me.y = beside[1];
        signal("notice", pet.name + " is back, good as new.", { x: me.x, y: me.y });
      }
      me.health ??= FROG_HEALTH;
      // Caught under a blow or a shell meant for the boat.
      if (state.time >= (me.mercy || 0) && !sunk) {
        const blow = state.hazards.some((h) => h.landed && h.harm > 0 && h.t < h.warn + h.live && inHazard(h, me.x, me.y)) ||
          state.shots.some((s) => s.enemy && s.age > (s.life || 9) - 0.12 && Math.hypot(s.x - me.x, s.y - me.y) < (s.radius || 30));
        if (blow) {
          me.health--; me.mercy = state.time + 1.2;
          if (me.health <= 0) { pet.reviveAt = Date.now() + FROG_REVIVE; signal("notice", pet.name + " is knocked out and dives. Back in five minutes.", { x: me.x, y: me.y }); return; }
        }
      }
      if (sunk) { me.job = null; paddle(); return; }
      if (me.mood === "ride") {
        sit(); me.heading = boat.angle;
        if (speed > 26) { hop(beside, 0.45, 34); return; }   // she's under way again: over the side
        if (me.t <= 0) answer();
        return;
      }
      if (me.mood === "swim") {
        paddle();
        if (answer()) return;
        if (me.idle > 7 && Math.hypot(me.x - beside[0], me.y - beside[1]) < 40) hop(seat, 0.55, 46, true);   // (it treads water a while first)
        return;
      }
      const job = me.job;
      const at = job && (job.frog ? state.frogs.find((one) => one.id === job.frog) : entities.get(job.foe));
      const harm = () => (job && job.foe && at ? Math.max(1, Math.round(at.maxHp * (state.boss?.id === at.id ? 0.012 : 0.07))) : 0);
      // Back to whatever it was doing: resting if the boat lies still, in the water if not.
      // Is what it went out after still there to be fought?
      const still = () => Boolean(job && at && !sunk && distance(at, boat) < 560 &&
        (job.frog ? state.frogs.includes(at) && at.mood !== "swim" : at.visible && !at.spent && !at.downed && !at.asleep && at.hp > 0));
      // Two plain attacks and then the big one, round and round.
      const nextMove = () => { me.combo = ((me.combo ?? -1) + 1) % 3; me.move = me.combo === 1 ? "kick" : me.combo === 2 ? "spin" : "chop"; return me.combo === 2; };
      const blow = () => {
        const ult = nextMove();
        if (job.frog) { if (at.mood !== "board") frogShoo(at, "pal"); }
        else if (at.hp > 0) {
          const dent = harm() * (ult ? 3 : 1);
          signal("assist", "", { species: pet.boss, pet: pet.id, x: at.x, y: at.y, damage: dent, target: at.species });
          wound(at, species[at.species], dent, "assist");
        }
        if (ult) {
          // the whirlwind catches everything hostile close by
          for (const other of [...state.creatures]) if (other !== at && other.visible && !other.spent && other.hp > 0 && (species[other.species].hostile || other.stalker) && distance(other, me) < 140)
            wound(other, species[other.species], Math.max(1, Math.round(other.maxHp * 0.1)), "assist");
          signal("notice", pet.name + " unleashes a whirlwind!", { x: me.x, y: me.y });
        }
        act("strike", ult ? 1.15 : 0.55);
      };
      const volley = () => {
        const ult = nextMove(), shots = ult ? 5 : me.combo === 1 ? 2 : 1, each = harm() * (ult ? 0.8 : me.combo === 1 ? 0.6 : 1);
        const aim = Math.atan2(at.y - me.y, at.x - me.x), far = Math.hypot(at.x - me.x, at.y - me.y);
        for (let k = 0; k < shots; k++) {
          const a = aim + (k - (shots - 1) / 2) * 0.09;
          frogShoot(me, gun, { x: me.x + Math.cos(a) * far, y: me.y + Math.sin(a) * far }, { pal: true, foe: job.foe, harm: each });
        }
        if (ult) signal("notice", pet.name + " lets everything fly!", { x: me.x, y: me.y });
        act("fire", ult ? 0.9 : 0.4);
      };
      const home = () => {
        if (me.pad && still()) { act("sit", 0.35); return; }   // it holds its pad until the fight is done
        me.job = null; me.pad = null; if (me.idle > 1.6 && me.aboard) { act("ride", 0.3); sit(); } else { me.mood = "swim"; me.z = 0; me.t = 0; } };
      if (me.mood === "sit" && job) {
        me.z = 0;
        if (!still() || state.frogs.some((one) => one.mood === "board" || one.mood === "ride")) { me.job = null; me.pad = null; me.mood = "swim"; me.t = 0; return; }
        look(at);
        if (me.t > 0) return;
        // It never stands still in a fight: between blows it springs round to a new side.
        const side = me.combo % 2 ? -1.5 : 1.5;
        if (gun) {
          const dx = at.x - me.x, dy = at.y - me.y, far = Math.hypot(dx, dy) || 1, along = side > 0 ? 44 : -44;
          hop([me.x - dy / far * along, me.y + dx / far * along], 0.4, 40);
        } else {
          const a = Math.atan2(me.y - at.y, me.x - at.x) + side, r = (at.size || 30) * 0.42 + me.size * 0.55;
          hop([at.x + Math.cos(a) * r, at.y + Math.sin(a) * r], 0.45, 52);
        }
        me.pad = me.to;
      } else if (me.mood === "aim") {
        if (me.aboard) sit(); if (at) look(at);
        if (me.t <= 0) { if (at) volley(); else act("fire", 0.4); }
      } else if (me.mood === "leap") {
        const k = clamp(1 - me.t / me.dur, 0, 1), boarding = me.boarding;
        const end = job ? me.to : boarding ? seat : beside, z1 = boarding ? 11 : 0;
        me.x = me.from[0] + (end[0] - me.from[0]) * k; me.y = me.from[1] + (end[1] - me.from[1]) * k;
        me.z = me.z0 * (1 - k) + z1 * k + Math.sin(Math.PI * k) * me.arc;
        if (k >= 1) {
          if (!job) { if (boarding) { me.aboard = true; act("ride", 0.3); sit(); } else home(); return; }
          me.z = 0;
          if (gun) { if (at) look(at); act("aim", 0.55); return; }
          if (at) look(at);
          if (at) blow(); else act("strike", 0.5);
        }
      } else if (me.t <= 0) home();
      else if (me.aboard) sit();
    }

    // The harpoon: thrown at what has come up, for the animals a line cannot lift.
    function harpoon(x, y) {
      if (shooBoarder(x, y)) return true;
      // With something already on the iron, another throw is another iron in it.
      if (state.haul) return strike();
      if (state.reel || state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (state.level < HARPOON_LEVEL) return refuse("The harpoon comes at level " + HARPOON_LEVEL);
      if (state.time < harpoonAt) return false;
      const boat = state.boat, dx = x - boat.x, dy = y - boat.y, range = Math.hypot(dx, dy) || 1, reach = Math.min(range, (harpoonById[state.harpoonId] || HARPOONS[0]).reach);
      const px = boat.x + dx / range * reach, py = boat.y + dy / range * reach;
      harpoonAt = state.time + HARPOON_COOLDOWN;
      const frog = frogNear(px, py, 34);
      if (frog) {
        signal("harpoon", "", { x: frog.x, y: frog.y, fromX: boat.x, fromY: boat.y, hit: true });
        frogIron(frog);
        return true;
      }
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
      if (best.chief) return hookChief(best);
      // Heavy animals, legends, and anything of a fair size that is above the boat's level: the iron holds, and the
      // animal runs with the boat in tow. Anything else is rod or net work.
      const level = best.level || data.level || 1;
      if (!heavy(data) && !data.legend && !(level > state.level && best.size >= HAUL_SIZE)) {
        scare(best, 2.4);
        signal("escape", "Too small for a harpoon. Use the rod or the net.", { x: best.x, y: best.y, species: best.species, reason: "missed" });
        return true;
      }
      return startHaul(best);
    }

    // ---- the haul ------------------------------------------------------------------------------------------------
    // `state.haul` = { id, species, name, level, gap, hp, maxHp, pull: [x, y] (unit: the way it drags), rope (0..1: at
    // 1 it parts), speed (how fast it is towing the boat now), t (seconds so far), hits, crits, rage (0..1: a fierce
    // one rams at 1), open (an iron now is a crit), phase ('surge' | 'tire' | 'dive' | 'stun' | 'ram'), dive (irons
    // miss), wind (1..0: how fresh it is), against (the boat is pulling against it), cool (1..0 until the next iron),
    // length (the rope), x, y (where the animal is) }.
    function startHaul(target) {
      const data = species[target.species], boat = state.boat, level = target.level || data.level || 1;
      rouse(target);
      const gap = Math.max(0, level - state.level), under = Math.max(0, data.requiredRod - state.equippedRod);
      // (A quarter more in it for each rod rank the boat is short of what it needs.)
      const maxHp = Math.round(haulIron(level, kitAt(level).gun) * haulIrons(data, target) * (1 + 0.25 * under));
      const away = Math.atan2(target.y - boat.y, target.x - boat.x);
      state.line = state.reel = null;
      state.haul = { id: target.id, species: target.species, name: target.name || data.name, level, gap, hp: maxHp, maxHp, pull: [Math.cos(away), Math.sin(away)], rope: 0, speed: 0, t: 0,
        hits: 0, crits: 0, rage: 0, open: false, phase: "surge", dive: false, wind: target.tiredUntil>state.time?target.windLeft:1, against: false, cool: 1, length: Math.max(120, Math.min(HAUL_ROPE, distance(target, boat) + 40)), x: target.x, y: target.y,
        // (its own: seconds left of this phase and spent in it, the bearing it is on and the one it is turning to, its top drag)
        left: 0.7, spent: 0, heading: away, want: away, top: haulDrag(data, target, gap), fierce: data.fierce || 0,
        // (the rings: irons in so far and irons needed to haul it, when the next beat falls, how far apart and how wide,
        // and how many beats may be lost)
        lean: 0, relief: 0, fatigue: 0, mash: 0, need: clamp(Math.ceil((3 + gap * 0.3 + under + (data.legend ? 2 : 0) + (target.age === "alpha" ? 1 : 0)) / (harpoonById[state.harpoonId] || HARPOONS[0]).pull) - (target.tiredUntil > state.time ? (target.windLeft <= 0.2 ? 2 : 1) : 0), 2, 8),
        at: 1.4, interval: clamp(1.25 - gap * 0.025, 0.85, 1.25), window: clamp(0.38 - gap * 0.007, 0.24, 0.38), slips: 0, maxSlips: 3, grade: null, gradeAt: -9, done: null, chance: 0 };
      state.seen[target.species] = true;
      signal("haul", (target.name || the(data)) + " is on the iron",
        { stage: "start", id: target.id, species: target.species, name: state.haul.name, level, hp: maxHp, maxHp, pull: [...state.haul.pull], x: target.x, y: target.y });
      return true;
    }
    function haulPhase(haul, phase, seconds) {
      haul.phase = phase;
      haul.left = seconds;
      haul.spent = 0;
      haul.dive = phase === "dive";
      signal("haul", "", { stage: phase, id: haul.id, pull: [Math.cos(haul.want), Math.sin(haul.want)], seconds, x: haul.x, y: haul.y });
    }
    // What it does next. A sprint ends in a tired stretch (the first HAUL_OPEN seconds of it are the opening); after
    // that it turns and sprints again, or now and then dives first; a yank or a ram ends in a tired stretch too.
    function nextHaulPhase(haul) {
      const turned = () => { haul.want = haul.heading + (0.7 + random() * 1.2) * (random() < 0.5 ? -1 : 1); };
      if (haul.phase === "surge" || haul.phase === "stun" || haul.phase === "ram") {
        if (haul.phase === "ram") haul.rage = 0;
        return haulPhase(haul, "tire", 1.2 + random() * 0.6 + (1 - haul.wind) * 1.0);
      }
      if (haul.phase === "tire" && random() < HAUL_DIVE) { turned(); return haulPhase(haul, "dive", 1.2 + random() * 0.8); }
      if (haul.phase === "tire") turned();
      haulPhase(haul, "surge", (1.2 + random()) * (0.6 + 0.4 * haul.wind));
    }
    // The owner's rule: the iron holds and the animal tries to pull away. A ring closes on a beat, as when landing a
    // fish; Space (or a click) on the beat puts another iron in it. With enough irons it is hauled to the boat. Too
    // many beats lost (or pressed out of time) and it tears free. (hp falls with each iron; rope is the strain.)
    function haulBeat(haul, grade) {
      haul.grade = grade;
      haul.gradeAt = haul.t;
      if (grade === "miss") haul.slips++;
    }
    function maintainHaul(dt, axes) {
      const haul = state.haul;
      if (!haul) return;
      const target = entities.get(haul.id), data = species[haul.species];
      if (state.wrecked > 0 || state.sinking) return void endHaul(false, "wrecked", "");
      if (!visible(target)) return void endHaul(false, "gone", "It tore free and is gone");
      haul.t += dt;
      haul.left -= dt;
      if (haul.stunned > 0 && (haul.stunned -= dt) <= 0) haul.phase = "surge";
      if (haul.left <= 0) { haul.want = haul.heading + (random() - 0.5) * 1.8; haul.left = 0.6 + random() * 0.5; }
      const swing = Math.atan2(Math.sin(haul.want - haul.heading), Math.cos(haul.want - haul.heading));
      haul.heading += clamp(swing, -2.4 * dt, 2.4 * dt);
      haul.pull = [Math.cos(haul.heading), Math.sin(haul.heading)];
      const x = Number(axes.x) || 0, y = Number(axes.y) || 0;
      haul.lean = clamp(-(x * haul.pull[0] + y * haul.pull[1]) / Math.max(1, Math.hypot(x, y)), -1, 1);
      haul.against = haul.lean > 0;
      if (haul.against && haul.done === null && haul.slips < haul.maxSlips) {
        // Up to one forgiven slip and one iron's worth of work per haul.
        if (haul.slips > 0 && haul.relief < 1) {
          haul.relief = Math.min(1, haul.relief + dt * haul.lean * 0.4);
          if (haul.relief === 1) haul.slips--;
        }
        haul.fatigue = Math.min(1, haul.fatigue + dt * haul.lean * 0.3);
      }
      haul.chance = clamp((haul.mash + haul.fatigue) / haul.need, 0, 1);
      haul.speed = haul.top * (haul.done === null ? 1 - 0.6 * haul.chance : 0.1);
      haul.rope = clamp((haul.slips - (haul.relief % 1)) / haul.maxSlips, 0, 1);
      haul.hp = Math.round(haul.maxHp * (1 - haul.chance));
      haul.open = true; haul.cool = 0;
      haul.x = target.x;
      haul.y = target.y;
      target.shown = 1;
      if (haul.done === null) {
        if (haul.t > haul.at + haul.window / 2) { haulBeat(haul, "miss"); haul.at += haul.interval; }
        if (haul.chance >= 1) { haul.done = haul.t; haul.verdict = true; }
        else if (haul.slips >= haul.maxSlips) { haul.done = haul.t; haul.verdict = false; }
        return;
      }
      // A held breath while the rope creaks, then the answer.
      if (haul.t < haul.done + 0.8) return;
      const won = haul.verdict;
      state.hazards = state.hazards.filter((h) => h.from !== target.id);
      if (won) { endHaul(true, "landed", ""); land(target, 0.8); return; }
      endHaul(false, "parted", "It tore free · throw on the beat, or forge a heavier harpoon");
      if (data.fierce) damage(Math.max(1, Math.round(kitAt(haul.level).hull * 0.04 * data.fierce * levelEdge(haul.level, state.level).harm)), target, the(data) + " turned on the boat", "haul");
    }
    // Another iron, if it is thrown on the beat.
    function strike() {
      const haul = state.haul;
      if (!haul || state.wrecked > 0 || haul.done !== null) return false;
      const target = entities.get(haul.id), boat = state.boat;
      if (!target) return false;
      // (A double tap is one press.)
      if (haul.t - haul.gradeAt < 0.2) return false;
      const off = Math.abs(haul.t - haul.at);
      if (off > haul.window / 2) { haulBeat(haul, "miss"); return false; }
      haul.mash++;
      haul.hits++;
      haulBeat(haul, off < haul.window * 0.22 ? "perfect" : "good");
      haul.at += haul.interval;
      haul.chance = clamp((haul.mash + haul.fatigue) / haul.need, 0, 1);
      signal("haul", "", { stage: "pull", id: haul.id, mash: haul.mash, need: haul.need, chance: haul.chance, x: target.x, y: target.y });
      signal("strike", "", { kind: "iron", shape: "iron", x: target.x, y: target.y, fromX: boat.x, fromY: boat.y, damage: 1, hp: haul.hp, crit: haul.grade === "perfect", against: haul.against, miss: false });
      return true;
    }
    function endHaul(won, reason, message) {
      const haul = state.haul;
      if (!haul) return false;
      const target = entities.get(haul.id);
      state.haul = null;
      if (won) { state.story.haul = 1; questTick("haul"); }
      if (target && !won) {
        state.hazards = state.hazards.filter((h) => h.from !== target.id);
        // It stays where the fight left it instead of swimming all the way home; a rare one is not seen again.
        target.baseX = target.goalX = target.x;
        target.baseY = target.goalY = target.y;
        if (species[haul.species].rare) mark(target); else { target.restUntil = state.time + 3; scare(target, 3); }
      }
      signal("haulEnd", message, { won, reason, id: haul.id, species: haul.species, name: haul.name, level: haul.level, seconds: Math.round(haul.t * 10) / 10, hits: haul.hits, crits: haul.crits, x: haul.x, y: haul.y });
      return true;
    }

    function net(x, y) {
      if (state.haul) return false;
      if (state.reel || state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (state.level < NET_LEVEL) return refuse("The fishing net comes at level " + NET_LEVEL);
      if (state.net || state.time < netAt) return false;
      const boat = state.boat;
      const dx = x - boat.x, dy = y - boat.y, range = Math.hypot(dx, dy) || 1;
      const reach = Math.min(range, NET_REACH);
      netAt = state.time + NET_COOLDOWN;
      state.net = { fromX: boat.x, fromY: boat.y, x: boat.x + dx / range * reach, y: boat.y + dy / range * reach, age: 0, life: 0.34 + reach / 520, radius: state.boatId==="dory"&&Math.hypot(boat.vx,boat.vy)<30?82:NET_RADIUS };
      return true;
    }

    // The rod throws the net by itself where a net is the better tool: on an egg, or on small fry crowded together.
    function netWorthy(x, y) {
      if (state.level < NET_LEVEL || state.line || state.reel || state.haul || state.net || state.time < netAt) return false;
      const at = { x, y };
      if (distance(state.boat, at) > NET_REACH + NET_RADIUS * 0.5) return false;
      const frog = frogNear(x, y, 30);
      if (frog && frogNetable(frog)) return true;
      let fry = 0;
      for (const item of entities.values()) {
        const data = species[item.species];
        if (!item.visible || data.hostile || data.boss || !catchable(item) || !netable(item) || distance(item, at) > Math.min(NET_RADIUS,27)) continue;
        fry += data.shoal || item.species === "reeffry" ? 2 : 1;
      }
      return fry >= 2;
    }

    function maintainNet(dt) {
      const cast = state.net;
      if (!cast) return;
      cast.age += dt;
      if (cast.age < cast.life) return;
      state.net = null;
      frogsNetted(cast);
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
      if (!site || !held || state.wrecked > 0 || state.haul) return;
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
      const stowed = looseItem(0.4), got = lootList({ crowns, gained, item: stowed, curio });
      signal("excavate", (site.ghost ? "Derelict searched" : digKinds[site.kind].name + " raised"), { x: site.x, y: site.y, id: site.id, kind: site.kind, tier, crowns, gained, curio, item: stowed, xp, from: "dig", loot: lootPlain(got), label: lootLabel(got), marked: Boolean(site.marked), ghost: Boolean(site.ghost) });
      charted.delete(site.id);
      if (state.event?.site === site.id) {
        if (ambush) {
          // It was bait: raiders come out from behind it.
          const foes = [];
          for (let k = 0; k < 2; k++) {
            const a = random() * TAU, foe = entity("ev" + state.event.id + "/ambush" + k, k === 0 && state.level >= 12 ? "corsair" : "raider", site.x + Math.cos(a) * 660, site.y + Math.sin(a) * 660, a + Math.PI, seed);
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
    // How far the pal sees trouble coming; what a bite takes off a hunter; and how many bites send it away.
    const PAL_SEES = 340, PAL_BITE = 0.2, PAL_DRIVES = 3;
    // What one dart at a boss takes off it: under one part in a hundred of its health, more for a big companion
    // and for a rare one. Over a fight that comes to a tenth or a fifth of the work. A tamed boss's dart is worth
    // `PET_ASSIST` of the health, times what it is like (`petSkill`); a moody one's swings from dart to dart.
    // (A boss now has two and a half times the health it had and its fight lasts as much longer, so against a boss a
    // dart is worth `ASSIST_BOSS` of that, and the share of the work stays what it was. A chief's fight is short.)
    function assistHarm(id, foe) {
      const craft = petCraft(), long = (foe.chief ? 1 : ASSIST_BOSS) * (buffOf("treat") ? 1 + itemById.treat.boost : 1);
      if (craft) return Math.max(1, Math.round(foe.maxHp * PET_ASSIST * long * craft.assist * (craft.swing ? 1 - craft.swing + random() * 2 * craft.swing : 1)));
      const data = species[id];
      const rare = data.legend ? 1.5 : data.rarity === "Rare" || data.rarity === "Colossal" || data.rare ? 1.3 : data.rarity === "Uncommon" ? 1.12 : 1;
      return Math.max(1, Math.round(foe.maxHp * (0.0075 + 0.0025 * clamp(data.size / 160, 0.3, 1)) * long * rare));
    }
    // The animal a hunting companion goes for: the nearest to the boat that is up, inside the range of the order.
    // It keeps to the one it has for as long as that one stays up and near.
    function huntFor(mate, range) {
      const boat = state.boat, fair = (item) => {
        const data = species[item.species];
        return item.visible && !item.spent && item.shown > 0.4 && !(item.buried > 0.5) && !data.boss && !data.hostile && !data.vessel && !data.machine;
      };
      const kept = mate.prey ? entities.get(mate.prey) : null;
      if (kept && fair(kept) && distance(kept, boat) < range * 1.15) return kept;
      let prey = null, nearest = range;
      for (const list of [state.schools, state.creatures]) for (const item of list) {
        if (!fair(item)) continue;
        const off = distance(item, boat);
        if (off < nearest) { prey = item; nearest = off; }
      }
      return prey;
    }
    function maintainCompanion(dt) {
      state.tow = null;
      state.hunt = null;
      const boat = state.boat, cos = Math.cos(boat.angle), sin = Math.sin(boat.angle);
      // (The companion is a species, or a tamed boss: "pet:<id>".)
      const key = state.companion, pet = petBy(key), id = pet ? pet.boss : key, data = id ? species[id] : null;
      state.escort = data && !pet?.frog ? state.escort.filter((mate) => mate.key === key).slice(0, 1) : [];
      // Something that mends the hull (a companion, or a relic worn) works while the boat is at sea and whole enough to float.
      if (state.wrecked <= 0) { const mend = perks().mend; if (mend && boat.hull > 0 && boat.hull < boat.maxHull) boat.hull = Math.min(boat.maxHull, boat.hull + mend * dt); }
      if (!pet?.frog) state.frogPal = null;
      if (!data) { towFresh = false; return; }
      if (pet?.frog) { towFresh = false; frogPalStep(pet, dt); return; }
      const rule = ORDERS[state.order], craft = petCraft();
      // After taking a blow for the boat it keeps well astern for a while. Told to guard, it swims at the hull's side.
      const shy = state.time < hangBackUntil, tight = state.order === "guard";
      const back = shy ? 150 : tight ? 6 : 30, side = shy ? 20 : tight ? 26 : 52 + Math.sin(state.time * 0.7) * 9;
      let x = boat.x - cos * back - sin * side, y = boat.y - sin * back + cos * side;
      let mate = state.escort[0];
      if (!mate) {
        const far = towFresh ? 0 : 480;
        mate = { id: "fleet-" + key, key, species: id, size: pet && !pet.radiant ? Math.round(64 * pet.size) : Math.min(data.size * 0.78, 110), x: x - cos * far, y: y - sin * far, angle: boat.angle,
          depth: pet && !pet.radiant ? 0.3 : Math.max(0.26, data.depth * 0.68), visible: true, buried: 0, act: "cruise", shown: 1, phase: 1 };
        // A tamed boss is drawn as a small one of its kind, grown from its own seed.
        if (pet) { mate.pet = pet; mate.seed = pet.seed; if (pet.radiant) mate.radiant = true; }
        state.escort.push(mate);
      }
      // In a boss fight it darts at the boss every four to six seconds, wounds it, and comes back to its station.
      const foe = state.boss?.stage === "fight" ? entities.get(state.boss.id) : state.foe ? entities.get(state.foe.id) : null;
      const fight = foe && fighting(foe) && foe.visible ? foe.fight : null;
      let ranging = false;
      if (state.order === "stay") {
        // It holds the spot it was told to hold, until the boat has gone too far to be waited for.
        if (!mate.hold) mate.hold = { x: mate.x, y: mate.y };
        if (distance(mate.hold, boat) > rule.leash) setOrder("follow", "far");
        else { x = mate.hold.x; y = mate.hold.y; }
      } else if (state.order === "hunt" && !fight && !shy && state.wrecked <= 0) {
        // It goes out to the nearest animal that is up and circles it; while it is on it, a hook holds better.
        const prey = huntFor(mate, rule.range);
        mate.prey = prey ? prey.id : null;
        if (prey) {
          const ring = 30 + prey.size * 0.3, turnAt = state.time * 0.9;
          x = prey.x + Math.cos(turnAt) * ring;
          y = prey.y + Math.sin(turnAt) * ring;
          const off = Math.hypot(x - boat.x, y - boat.y);
          if (off > rule.range) { x = boat.x + (x - boat.x) * rule.range / off; y = boat.y + (y - boat.y) * rule.range / off; }
          ranging = true;
          state.hunt = { id: prey.id, species: prey.species, x: prey.x, y: prey.y, on: distance(mate, prey) < ring + 45 };
        }
      }
      // A predator near the boat comes first: the pal puts itself between, bites, and drives it off.
      let threat = null;
      if (!fight && !shy && state.order !== "stay" && state.wrecked <= 0) {
        let nearest = PAL_SEES;
        for (const item of state.creatures) {
          const raiding = species[item.species].hostile && item.alert && !item.sealed && item.size < 200 && item.hp > 0;
          if (!item.visible || item.spent || !((item.stalker && item.stalker.phase !== "lurk") || item.ram || raiding)) continue;
          const off = distance(item, boat);
          if (off < nearest) { threat = item; nearest = off; }
        }
      }
      // A frog coming at the boat, or standing on it, comes before anything else: the pal leaps at it.
      const frog = fight || state.order === "stay" || state.wrecked > 0 || state.time < (mate.frogAt || 0) ? null :
        state.frogs.find((one) => (one.mood === "board" && one.t < one.dur - 0.25) || (one.mood === "leap" && one.threat && distance(one, boat) < 230));
      mate.biting = false;
      if (frog) {
        ranging = true; state.hunt = null; mate.biting = true;
        x = frog.x; y = frog.y;
        if (!mate.lunge || mate.lunge.id !== frog.id) { mate.lunge = { id: frog.id, at: state.time }; mate.pounce = state.time; }
        if (distance(mate, frog) < 42 || state.time - mate.lunge.at > 0.55) {
          mate.lunge = null; mate.frogAt = state.time + 0.9; mate.x = frog.x; mate.y = frog.y; mate.pounce = state.time + 0.001;
          frogShoo(frog, "pal");
          signal("assist", "", { species: id, pet: pet?.id, x: frog.x, y: frog.y, damage: 0, target: "frog" });
          signal("notice", (pet ? pet.name : data.name) + " knocks the frog away!", { x: frog.x, y: frog.y });
        }
      } else if (threat) {
        const off = distance(threat, boat) || 1;
        ranging = true;
        state.hunt = null;
        if (state.time >= (mate.biteAt || 0)) {
          x = threat.x; y = threat.y;
          mate.biting = true;
          if (distance(mate, threat) < threat.size * 0.3 + 34) {
            mate.biteAt = state.time + (tight ? 1.4 : 2.1);
            if (threat.stalker) {
              const hunter = threat.stalker, harm = Math.max(1, Math.round(threat.maxHp * PAL_BITE));
              Object.assign(hunter, { phase: "veer", t: 0, side: -hunter.side, bites: (hunter.bites || 0) + 1 });
              signal("assist", "", { species: id, pet: pet?.id, x: threat.x, y: threat.y, damage: harm, target: threat.species });
              wound(threat, species[threat.species], harm, "assist");
            } else if (species[threat.species].hostile) {
              const harm = Math.max(1, Math.round(threat.maxHp * 0.07));
              mate.pounce = state.time;
              signal("assist", "", { species: id, pet: pet?.id, x: threat.x, y: threat.y, damage: harm, target: threat.species });
              wound(threat, species[threat.species], harm, "assist");
            } else {
              threat.ram = false;
              threat.alarm = 2.5;
              signal("assist", "", { species: id, pet: pet?.id, x: threat.x, y: threat.y, damage: 0, target: threat.species });
            }
          }
        } else { x = boat.x + (threat.x - boat.x) / off * 55; y = boat.y + (threat.y - boat.y) / off * 55; }
      }
      if (!fight || state.wrecked > 0 || !rule.assist) mate.errand = null;
      else if (!mate.errand && !shy && state.time >= fight.assistAt) mate.errand = { out: true, until: state.time + 2.2 };
      if (mate.errand?.out) {
        x = foe.x;
        y = foe.y;
        if (distance(mate, foe) < foe.size * 0.3 + 30 || state.time > mate.errand.until) {
          mate.errand.out = false;
          fight.assistAt = state.time + (3.75 + random() * 1.6) * rule.assist * (craft?.pace || 1);
          const harm = assistHarm(id, foe);
          // A trickster's dart sometimes leaves it dazed: for a moment the gun does as much as against a winded one.
          const daze = Boolean(craft?.daze && random() < craft.daze);
          if (daze) foe.dazed = state.time + 1.5;
          signal("assist", "", { species: id, pet: pet?.id, x: foe.x, y: foe.y, damage: harm, target: foe.species, daze });
          wound(foe, species[foe.species], harm, "assist");
        }
      } else if (mate.errand && Math.hypot(x - mate.x, y - mate.y) < 60) mate.errand = null;
      mate.act = mate.errand || mate.biting ? "charge" : ranging ? "hunt" : state.order === "stay" && mate.hold ? "rest" : "cruise";
      mate.target = mate.errand?.out || ranging ? { x, y } : null;
      const follow = 1 - Math.exp(-dt * (mate.errand || mate.biting ? 9 : tight && !shy ? 6 : ranging ? 3.2 : 2.2));
      let stepX = (x - mate.x) * follow, stepY = (y - mate.y) * follow;
      const stride = Math.hypot(stepX, stepY), most = (mate.errand || mate.biting ? 520 : (ranging ? 260 : 200) + Math.hypot(boat.vx, boat.vy) * 1.1) * dt;
      if (stride > most) { stepX *= most / stride; stepY *= most / stride; }
      mate.x += stepX;
      mate.y += stepY;
      turn(mate, stride > most * 0.6 ? Math.atan2(stepY, stepX) : boat.angle + Math.sin(state.time * 0.5) * 0.15, dt, mate.errand ? 9 : 3, mate.errand ? 12 : 4);
      towFresh = false;
      if (state.wrecked > 0) return;
      const p = perks();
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
    // A parcel is what a carrier bird drops (`interact("gift", "x,y")`): at most one a minute, never further than
    // `GIFT_REACH` from the boat, and worth four or five barrels.
    const GIFT_REACH = 600, GIFT_EVERY = 60, GIFT_CROWNS = [25, 36], GIFT_GLIMMER = 0.2, GIFT_CURIO = 0.06;
    let flotsamId = 0, giftAt = 0;
    function dropGift(text) {
      const [gx, gy] = String(text ?? "").split(",").map(Number);
      if (!Number.isFinite(gx) || !Number.isFinite(gy) || state.wrecked > 0 || state.time < giftAt) return false;
      if (Math.hypot(gx - state.boat.x, gy - state.boat.y) > GIFT_REACH) return false;
      giftAt = state.time + GIFT_EVERY;
      // (If the bird let go over land, it comes down in the water at the nearest shore.)
      let x = gx, y = gy;
      for (const island of state.islands) {
        const off = Math.hypot(x - island.x, y - island.y), need = island.radius + 34;
        if (off >= need) continue;
        const a = off > 1 ? Math.atan2(y - island.y, x - island.x) : 0;
        x = island.x + Math.cos(a) * need;
        y = island.y + Math.sin(a) * need;
      }
      state.flotsam.push({ id: "f" + flotsamId++, kind: "parcel", x, y, angle: random() * TAU, phase: random() * TAU, gift: true });
      signal("gift", "", { x, y });
      return true;
    }
    let flotsamAt = 0, flotsamClock = 0;
    let eggAt = 35;
    const eggWater = (x, y) => { const w = biomeAt(x, y); return SHALLOWS.includes(w) || w === "volcano" ? w : null; };
    function eggRoll(water) {
      const rich = EGG_RICH[water] || 1, weights = EGG_TIERS.map((t, i) => t.share * (i >= 1 ? rich : 1));
      let roll = random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < weights.length; i++) { roll -= weights[i]; if (roll <= 0) return i; }
      return 0;
    }
    // What is in it: a plain animal, a rare one, or (the two highest) one of the bosses: legendary from the first two
    // boss tiers, god from the last two.
    function eggInside(tier) {
      if (tier >= 4) {
        const pool = bossIds.filter((id) => id !== "abyssworm" && (tier === 4 ? (BOSS_TIER[id] ?? 1) <= 1 : (BOSS_TIER[id] ?? 1) >= 2));
        return { boss: pool[Math.floor(random() * pool.length)] };
      }
      const pool = Object.keys(species).filter((id) => { const d = species[id];
        return d && !d.boss && !d.hostile && !d.vessel && !d.machine && !d.legend && !d.npc && d.size > 0 && (tier === 0 ? !d.rare : tier === 1 ? true : tier === 2 ? d.rare || d.size >= 90 : d.size >= 70); });
      return { species: pool[Math.floor(random() * pool.length)] };
    }
    function hatchEgg(egg) {
      if (Date.now() < egg.readyAt) return false;
      const tier = EGG_TIERS[egg.tier];
      let pet = null, friend = null;
      if (egg.boss || egg.tier >= 2) {   // a frog climbs out
        if (state.friends.length + state.pets.length >= PAL_SLOTS) { if (!egg.waiting) { egg.waiting = true; signal("egg", "An egg is ready, but there is no room for another pal", { stage: "full", egg: { ...egg } }); } return false; }
        for (let seed = egg.seed >>> 0; !pet || state.pets.some((one) => one.id === pet.id); seed++) pet = frogPet({ breed: frogBreedOf(seed), seed, size: 30, fancy: egg.tier >= 3 });
        pet.egg = tier.id;
        state.pets.push(pet);
        if (!state.companion) { state.companion = "pet:" + pet.id; syncHull(); }
      } else { state.inventory[egg.species]++; friend = egg.species; }
      state.eggs = state.eggs.filter((e) => e !== egg);
      gainXp(15 + egg.tier * 25);
      const name = pet ? pet.name : species[friend].name;
      signal("egg", name + " hatched from the " + tier.name.toLowerCase() + " egg", { stage: "hatch", tier: egg.tier, tierName: tier.name, species: egg.species || null, boss: egg.boss || null, pet, name, x: state.boat.x, y: state.boat.y });
      return true;
    }
    function maintainEggs(dt) {
      const boat = state.boat;
      state.eggSites = state.eggSites.filter((e) => !e.taken && distance(e, boat) < 1700);
      eggAt -= dt;
      if (eggAt <= 0) {
        const water = eggWater(boat.x, boat.y);
        eggAt = (EGG_EVERY[0] + random() * (EGG_EVERY[1] - EGG_EVERY[0])) / Math.sqrt(EGG_RICH[water] || 1);
        if (water && state.eggSites.length < EGG_SITES && !state.boss && !state.sinking && distance(boat, state.port) > 420) {
          for (let k = 0; k < 10; k++) {
            const a = random() * TAU, r = 300 + random() * 320, x = boat.x + Math.cos(a) * r, y = boat.y + Math.sin(a) * r, w = eggWater(x, y);
            if (!w || solidAt(x, y, 30) || state.islands.some((island) => Math.hypot(island.x - x, island.y - y) < island.size * 0.5 + 40)) continue;
            const tier = eggRoll(w), site = { id: "egg" + Math.floor(random() * 1e9).toString(36), x, y, tier, seed: Math.floor(random() * 4294967296), ...eggInside(tier), born: state.time };
            state.eggSites.push(site);
            signal("egg", "", { stage: "appear", tier, tierName: EGG_TIERS[tier].name, x, y });
            break;
          }
        }
      }
      // The clock is the real one, so eggs keep warming while the game is closed.
      const now = Date.now();
      for (const egg of [...state.eggs]) {
        egg.left = Math.max(0, Math.round((egg.readyAt - now) / 1000));
        if (now >= egg.readyAt) hatchEgg(egg);
      }
    }
    // Eggs lie on the bed: the rod hooks one and winds it up.
    function takeEgg(site) {
        const tier = EGG_TIERS[site.tier];
        site.taken = true;
        const now = Date.now(), egg = { id: site.id, tier: site.tier, species: site.species || null, boss: site.boss || null, seed: site.seed, foundAt: now, readyAt: now + tier.minutes * 60000, left: tier.minutes * 60 };
        state.eggs.push(egg);
        gainXp(10 + site.tier * 15);
        signal("egg", tier.name + " egg · hatches in " + (tier.minutes >= 60 ? tier.minutes / 60 + " h" : tier.minutes + " min"), { stage: "found", tier: site.tier, tierName: tier.name, minutes: tier.minutes, egg: { ...egg }, x: site.x, y: site.y });
    }
    function hookEgg(x, y, slack) {
      const at = { x, y }, egg = state.eggSites.find((site) => !site.taken && distance(site, at) < slack && distance(site, state.boat) <= tackle().reach + 30);
      if (!egg) return false;
      if (state.eggs.length >= EGG_HOLD) { signal("egg", "The egg basket is full: " + EGG_HOLD + " at most", { stage: "full", x: egg.x, y: egg.y }); return true; }
      state.salvage = { id: egg.id, egg: true, float: false, x: egg.x, y: egg.y, t: 0, need: 1.3 + egg.tier * 0.45 };
      signal("cast", "", { x: egg.x, y: egg.y, species: null, salvage: true });
      return true;
    }
    function maintainFlotsam() {
      const boat = state.boat, dt = clamp(state.time - flotsamClock, 0, 0.25);
      flotsamClock = state.time;
      let about = 0;
      for (const chest of state.tyrantChests) if (distance(chest, boat) < 900 && !state.flotsam.some((item) => item.tyrant === chest.id))
        state.flotsam.push({ id: "f" + flotsamId++, kind: "chest", x: chest.x, y: chest.y, angle: 0, phase: 0, tyrant: chest.id });
      for (const item of state.flotsam) {
        const off = distance(item, boat), plain = !item.wreck && !item.gift && !item.errand && !item.tyrant;
        if (item.wreck) {
          // Wreckage drifts, slowing (50 to 150 in all), and goes under when its time is up (`left` counts down from `life`).
          item.left -= dt;
          item.x += item.vx * dt; item.y += item.vy * dt;
          const slow = Math.exp(-dt * 0.06); item.vx *= slow; item.vy *= slow;
          if (item.left <= 0 || off > 1500) item.gone = true;
        } else if (off > (plain ? FLOTSAM_GONE : 1500)) item.gone = true;
        if (plain && !item.gone) about++;
        // (A trophy or a flag is never lost with a piece nobody came for: it is kept for the boat.)
        if (item.gone && item.keeps) {
          const got = takeLoot(item.loot.filter((one) => one.kind === "trophy" || one.kind === "flag"));
          if (got.length) signal("pickup", "", { x: item.x, y: item.y, kind: item.kind, from: item.from, crew: item.crew, loot: lootPlain(got), label: lootLabel(got), crowns: 0, gained: [], bait: null, curio: null, item: null, xp: 0, wreck: true, late: true });
        }
      }
      // One more thing adrift, when it is time and there is room: near enough to be come upon, ahead of a boat under way.
      if (state.time >= flotsamAt && about < FLOTSAM_MOST[livelyAt(boat.x, boat.y) < 0.6 ? 0 : 1]) {
        for (let tries = 0; tries < 4; tries++) {
          const moving = Math.hypot(boat.vx, boat.vy) > 30;
          const a = moving ? Math.atan2(boat.vy, boat.vx) + (random() - 0.5) * 1.8 : random() * TAU, d = FLOTSAM_NEAR[0] + random() * (FLOTSAM_NEAR[1] - FLOTSAM_NEAR[0]), x = boat.x + Math.cos(a) * d, y = boat.y + Math.sin(a) * d;
          if (distance({ x, y }, state.port) < 320 || state.islands.some((island) => distance(island, { x, y }) < island.size * 0.5 + 40) || solidAt(x, y, 30)) continue;
          const pick = random();
          state.flotsam.push({ id: "f" + flotsamId++, kind: pick < 0.4 ? "barrel" : pick < 0.7 ? "crate" : pick < 0.9 ? "bottle" : "chest", x, y, angle: random() * TAU, phase: random() * TAU });
          flotsamAt = state.time + FLOTSAM_EVERY[0] + random() * (FLOTSAM_EVERY[1] - FLOTSAM_EVERY[0]);
          break;
        }
      }
      for (const item of state.flotsam) {
        if (item.gone || state.wrecked > 0 || (!item.hooked && distance(item, boat) > 36 && !carried(item))) continue;
        // (What an errand was sent for is not opened: it goes back to who lost it.)
        if (item.errand) { item.taken = true; errandFound(item); continue; }
        if (item.tyrant) { item.taken = true; openTyrant(item.tyrant); continue; }
        // What is in it: wreckage was filled when the ship went down, the rest is decided as it is opened.
        let loot = item.loot, xp = item.wreck ? 4 : 3;
        if (!loot) {
          const far = clamp(Math.hypot(item.x, item.y) / 2500, 0, 2), basic = ["scale", "fiber", "plate", "salvage"];
          loot = [];
          if (item.kind === "barrel") loot.push(found.crowns(4 + Math.floor(random() * (9 + far * 10))));
          else if (item.kind === "crate") loot.push(found.material(basic[Math.floor(random() * basic.length)], 1 + Math.floor(random() * (2 + far))));
          else if (item.kind === "bottle") { loot.push(found.crowns(2 + Math.floor(random() * 6))); xp = 14 + Math.floor(far * 10); }
          else if (item.kind === "parcel") {
            // What a carrier bird let fall: a purse, a few baits, sometimes glimmer, rarely a curio nobody has yet.
            loot.push(found.crowns(GIFT_CROWNS[0] + Math.floor(random() * (GIFT_CROWNS[1] + far * 40))));
            loot.push(found.item(["worm", "shrimp", "glow"][Math.floor(random() * 3)], 2 + Math.floor(random() * 3)));
            if (random() < GIFT_GLIMMER) loot.push(found.material("glimmer", 1));
            if (random() < GIFT_CURIO) {
              const missing = Object.keys(curios).filter((key) => !state.curios[key]);
              if (missing.length) loot.push(found.curio(missing[Math.floor(random() * missing.length)]));
            }
            xp = 12;
          } else {
            loot.push(found.crowns(30 + Math.floor(random() * (50 + far * 60))));
            loot.push(found.material(random() < 0.5 ? "pearl" : "plate", 1 + Math.floor(random() * 2)));
            if (random() < 0.12) loot.push(found.material("glimmer", 1));
            xp = 20;
          }
          // Now and then there is something to use in it: often in a chest or a parcel, seldom in a barrel.
          const extra = rollItem(item.kind === "chest" || item.kind === "parcel" ? 0.5 : item.kind === "crate" ? 0.25 : 0.12);
          if (extra) loot.push(found.item(extra, 1));
        }
        const got = takeLoot(loot);
        if (item.message) openBottle(item);
        item.taken = true;
        // (The older fields are kept beside `loot`: crowns, gained, bait, curio, item.)
        const baitOf = got.find((one) => one.kind === "item" && itemById[one.id].kind === "bait"), thing = got.find((one) => one.kind === "item" && itemById[one.id].kind !== "bait");
        signal("pickup", "", { x: item.x, y: item.y, kind: item.kind, from: item.from || (item.gift ? "bird" : "sea"), crew: item.crew || null, name: item.name, loot: lootPlain(got), label: lootLabel(got),
          crowns: got.reduce((sum, one) => sum + (one.kind === "crowns" ? one.n : 0), 0), gained: got.filter((one) => one.kind === "material").map((one) => [one.id, one.n]), bait: baitOf ? [baitOf.id, baitOf.n] : null,
          curio: got.find((one) => one.kind === "curio")?.id ?? null, item: thing ? [thing.id, thing.n] : null, xp: gainXp(xp), wreck: Boolean(item.wreck) });
      }
      state.flotsam = state.flotsam.filter((item) => !item.taken && !item.gone);
    }

    // The moment worth the whole voyage: something rare comes up where you can see it. And the sea feeds on itself:
    // now and then a hunter goes through a shoal.
    let huntAt = 6;
    function maintainSightings() {
      const boat = state.boat;
      for (const item of state.creatures) {
        const data = species[item.species];
        // (Only a legend is called out, and each legend once a voyage. A rare or a shiny one is not: see the radiant.)
        if (!item.visible || item.spent || !data.legend || data.boss) continue;
        const up = item.shown > 0.4 && distance(item, boat) < 430 * (1 + perks().sight);
        if (up && !item.spotted && !marks.has("spotted:" + item.species)) {
          marks.add("spotted:" + item.species);
          signal("spot", "", { x: item.x, y: item.y, species: item.species, legend: Boolean(data.legend), shiny: Boolean(item.shiny) });
        }
        item.spotted = up;
      }
      if (state.time < huntAt) return;
      huntAt = state.time + 5 + random() * 6;
      for (const hunter of state.creatures) {
        const data = species[hunter.species];
        if (!hunter.visible || hunter.stalker || !data.fierce || data.boss || data.size < 60 || distance(hunter, boat) > 620 || state.line?.targetId === hunter.id) continue;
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

    // ---- the radiant ------------------------------------------------------------------------------------------------
    // One animal at a time that glows under the water. No words: it is seen, or it is missed.
    //   RADIANT_EVERY  seconds at sea between one and the next;  RADIANT_FIRST  never before this many seconds of a save
    //   RADIANT_RING   how far from the boat it is chosen;  RADIANT_SECONDS  how long it stays
    //   RADIANT_NEAR   the `near` event;  RADIANT_UP  the share of the time it is up where a hook reaches
    //   RADIANT_WARY   how close the boat may come before it shies (a third of an ordinary wary animal's)
    //   RADIANT_PACE   its speed as a share of its usual;  RADIANT_BEATS  the fewest beats of its fight
    //   RADIANT_PAY    crowns: this many times what the catch sells for;  RADIANT_XP  bonus experience;  RADIANT_GLIMMER
    let radiantIn = RADIANT_EVERY[0] + random() * (RADIANT_EVERY[1] - RADIANT_EVERY[0]);
    const radiantNote = (stage, item, more) => signal("radiant", "", { stage, id: item.id, species: item.species, x: item.x, y: item.y, ...more });
    const radiantBusy = () => Boolean(state.reel || state.haul || state.foe || state.wrecked > 0 || state.sinking || state.boss || state.nearPort);
    function radiantFit(item) {
      const data = species[item.species];
      return item.visible && !item.spent && !item.chief && !item.npc && !item.mark && !item.leaving && !data.boss && !data.hostile && !data.machine && !data.vessel && !data.legend && !heavy(data) &&
        data.requiredRod <= state.equippedRod && (item.level || data.level || 1) - state.level <= 8 && state.line?.targetId !== item.id;
    }
    function makeRadiant(item) {
      item.radiant = true;
      item.wasTemper = item.temper;
      // (An elusive one would dive at the first alarm: this one only shies.)
      if (item.temper === "elusive") item.temper = "skittish";
      item.leaving = false;
      rareClock.delete(item.id);
      state.radiant = { id: item.id, species: item.species, x: item.x, y: item.y, left: RADIANT_SECONDS, seen: false };
      radiantNote("appear", item, { left: RADIANT_SECONDS });
      return true;
    }
    // It is an ordinary animal again (or gone under, when its time ran out).
    function endRadiant(stage, sink) {
      const now = state.radiant;
      if (!now) return;
      const item = entities.get(now.id);
      state.radiant = null;
      radiantIn = RADIANT_EVERY[0] + random() * (RADIANT_EVERY[1] - RADIANT_EVERY[0]);
      if (item) {
        item.radiant = false;
        if (item.wasTemper) item.temper = item.wasTemper;
        if (sink) { scare(item, 5); item.restUntil = state.time + 20; item.shown = Math.min(item.shown, 0.2); }
      }
      if (stage) signal("radiant", "", { stage, id: now.id, species: now.species, x: item ? item.x : now.x, y: item ? item.y : now.y });
    }
    function callRadiant(force) {
      const boat = state.boat;
      let best = null, bestOff = Infinity;
      for (const item of state.creatures) {
        if (!radiantFit(item)) continue;
        const off = distance(item, boat);
        if (force ? off < 120 || off > 900 : off < RADIANT_RING[0] || off > RADIANT_RING[1]) continue;
        // (Forced, the nearest; otherwise any in the ring, the middle of it first.)
        const score = force ? off : Math.abs(off - (RADIANT_RING[0] + RADIANT_RING[1]) / 2) + random() * 80;
        if (score < bestOff) { best = item; bestOff = score; }
      }
      return best ? makeRadiant(best) : false;
    }
    function maintainRadiant(dt) {
      const now = state.radiant;
      if (!now) {
        if (radiantBusy()) return;
        radiantIn -= dt;
        if (radiantIn > 0 || state.time < RADIANT_FIRST) return;
        // Nothing fit in the ring just now: look again in a few seconds.
        if (!callRadiant(false)) radiantIn = 4;
        return;
      }
      const item = entities.get(now.id);
      if (!item || !item.visible || item.spent) { endRadiant("gone", false); return; }
      now.x = item.x; now.y = item.y;
      const off = distance(item, state.boat);
      if (!now.seen && off < RADIANT_NEAR) { now.seen = true; radiantNote("near", item, { left: Math.round(now.left) }); }
      // (Its time does not run while it is on the line.)
      if (state.line?.targetId !== item.id && state.reel?.id !== item.id) now.left = Math.max(0, now.left - dt);
      if (now.left <= 0 || off > 1500) endRadiant("gone", true);
    }

    // ---- chance events ---------------------------------------------------------------------------------------------
    // One thing at a time, two to four minutes apart, 40 to 120 seconds long, somewhere ahead of the boat. Which one
    // depends on the water and the player's level. `state.event` is { id, kind, x, y, radius, age, life, ... }.
    let eventAt = state.time + 90 + (hash(3, 7, seed ^ (state.time | 0)) * 60);
    let eventSeq = Math.max(0, Math.floor(save?.eventSeq) || 0), stormTick = 0, bloomTick = 0;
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
      const keep = (item) => !item.spent && (item.lampKeeper || item.lampGuard || item.challenger || distance(item, boat) < 1700) && !(item.leaving && item.shown < 0.05);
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
      // (Not the ones that live on the bottom: a herd of them lies down and naps half way across.)
      const large = (residents[water] || []).filter((id) => species[id].size >= 100 && !species[id].rare && species[id].level <= here.level + 6 && !bottomOf(species[id]));
      const rares = (residents[water] || []).filter((id) => species[id].rare && species[id].level <= level + 12);
      const open = !SHALLOW_WATER.has(water);
      const odds = {
        frenzy: small.length ? 3 : 0, migration: large.length && level >= 3 ? 2 : 0, bloom: 2, bottle: 2,
        storm: far > 900 ? 2 : 0, ghost: level >= 3 && far > 900 ? 1.5 : 0,
        whirlpool: DEEP_WATER.has(water) && far > 1200 && level >= 5 ? 1.5 : 0,
        merchantInTrouble: level >= 6 && far > 1500 && open ? 1 : 0,
        // Only in pirate water: now and then a whole fleet forms up ahead, and the sea says so.
        fleet: level >= 15 && open && piracyAt(boat.x, boat.y) ? 2 : 0,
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
      // How far ahead it begins. Fish coming up may do so close by; a patch of light, a hulk, a turning sea or
      // anything with guns begins out of sight, so that nothing is ever made on top of the boat.
      const reach = { frenzy: [420, 520], migration: [420, 520], storm: [420, 520], bloom: [580, 700], bottle: [600, 780], ghost: [780, 960], whirlpool: [740, 900], merchantInTrouble: [840, 1000], fleet: [880, 1040] }[kind] || [420, 520];
      const spot = eventSpot(reach[0], reach[1]);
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
      } else if (kind === "fleet") {
        // The Gallows Tide with a cutter and three raiders: no longer part of the sea's furniture, but an occasion.
        const ev = beginEvent(kind, spot, 180, "Sails on the horizon. A pirate fleet is forming up.", { radius: 320, foes: [], left: 0 });
        const crew = atlas.seaAt(boat.x, boat.y).crew;
        let leadShip = null;
        ["flagship", "corsair", "raider", "raider", "raider"].forEach((ship, k) => {
          const a = spot.a + 1.6 + k * 1.3, r = k ? 110 + k * 24 : 0, foe = flyColours(guest("p" + k, ship, spot.x + Math.cos(a) * r, spot.y + Math.sin(a) * r, spot.a + Math.PI), crew);
          if (!k && crew) foe.name = crew.flagship + ", " + crew.captain + "'s flagship";
          if (k) lesser(foe, leadShip); else leadShip = foe;
          guests.creatures.push(foe);
          ev.foes.push(foe.id);
        });
        ev.left = ev.foes.length;
        signal("fleet", crew ? crew.name + " are forming up ahead" : "A pirate fleet is forming ahead", { x: spot.x, y: spot.y, ships: ev.foes.length, crew: crew?.id, name: crew?.name });
      } else {
        // The trading junk, with raiders on it. One already near is the one in trouble; otherwise one sails in.
        let junk = state.creatures.find((item) => item.visible && species[item.species].vessel && !species[item.species].npc && distance(item, boat) < 1300);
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
        if (state.wrecked > 0 || state.sinking || state.reel || state.haul || state.boss || state.level < 2 || atPort() || Math.hypot(boat.x, boat.y) < 700) return;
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
        endEvent(ev.kind === "storm" ? "The sky clears" : ev.kind === "merchantInTrouble" ? "The Kettle & Shell has got away on its own" : ev.kind === "fleet" ? "The fleet has gone its own way" : "");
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

    // The chart and an untargeted cast use the same local population. Rare animals and
    // harpoon quarry still need to be found at sea. Bait changes the odds, not the field guide.
    function rodPool(x,y) {
      return ecologyOf(biomeAt(x,y),x,y).species.filter(({id})=>{
        const d=species[id];
        return !d.hostile && !d.boss && !d.vessel && !d.machine && !d.rare && !d.legend && !heavy(d);
      });
    }
    function drawCatch(x,y,bait) {
      const choices=rodPool(x,y);
      const weight=entry=>entry.weight*(bait!=="none" && species[entry.id].bait===bait ? 3 : 1);
      let roll=random()*choices.reduce((n,entry)=>n+weight(entry),0);
      return choices.find(entry=>(roll-=weight(entry))<0) || choices.at(-1);
    }
    // Snap only to an animal the player actually aimed at. Empty water belongs to the float.
    function chooseTarget(x,y,reach) {
      const point={x,y};
      let best=null,score=Infinity;
      for(const item of entities.values()){
        const d=species[item.species];
        if(!visible(item)||d.hostile||!catchable(item)||state.time<(item.restUntil??0))continue;
        if(distance(state.boat,item)>(d.boss?430:reach))continue;
        const gap=distance(point,item);
        if(gap>Math.max(25,item.size*(d.boss?.47:.34)))continue;
        if(gap<score){best=item;score=gap}
      }
      return best;
    }
    // Until the hook sets, a cast in open water is just a saved float. The ordinary
    // reel owns its one fish during the fight. It never becomes a permanent spawn.
    function hookWater(line) {
      const target=entity(line.targetId,line.species,line.x,line.y,Math.atan2(line.y-state.boat.y,line.x-state.boat.x),line.salt);
      Object.assign(target,{waterCatch:true,visible:true,shown:1,placed:true,level:Math.min(target.level,state.level+LEVEL_OVER.animal)});
      entities.set(target.id,target);
      state.schools.push(target);
      return target;
    }
    function releaseWater(target) {
      target.visible=false;
      entities.delete(target.id);
      const at=state.schools.indexOf(target);
      if(at>=0)state.schools.splice(at,1);
    }

    // The rod brings up things as well as fish: a cast on a barrel, crate or chest drags it in, and a cast on a site
    // on the bottom (within reach) winds it up without stopping over it. A second click lets go.
    function hookSunk(x, y) {
      const boat = state.boat, reach = tackle().reach;
      const aimed = (item, slack) => distance(item, { x, y }) < slack && distance(item, boat) <= reach;
      const floating = state.flotsam.find((item) => !item.taken && !item.gone && !item.errand && aimed(item, 34));
      const site = floating ? null : state.digs.find((dig) => !dig.done && dig.tell > 0.3 && aimed(dig, 55));
      const found = floating || site;
      if (!found) return false;
      state.salvage = { id: found.id, float: Boolean(floating), x: found.x, y: found.y, t: 0, need: floating ? 0.9 : 1.6 + site.tier * 0.7 };
      signal("cast", "", { x: found.x, y: found.y, species: null, salvage: true });
      return true;
    }
    function maintainSalvage(dt) {
      const job = state.salvage;
      if (!job) return;
      const found = (job.egg ? state.eggSites : job.float ? state.flotsam : state.digs).find((item) => item.id === job.id);
      if (!found || found.done || found.taken || found.gone || state.wrecked > 0 || state.haul || state.reel || state.line || distance(found, state.boat) > tackle().reach + 90) { if (found && job.egg) found.rise = 0; state.salvage = null; return; }
      job.t += dt;
      job.x = found.x; job.y = found.y;
      if (job.egg) {
        found.rise = Math.min(1, job.t / job.need);
        if (job.t >= job.need) { state.salvage = null; takeEgg(found); }
        return;
      }
      if (job.float) {
        // It is dragged across the water to the hull, where the usual pickup takes it.
        const k = Math.min(1, dt / Math.max(0.05, job.need - job.t + dt));
        found.x += (state.boat.x - found.x) * k; found.y += (state.boat.y - found.y) * k;
        job.x = found.x; job.y = found.y;
        if (job.t >= job.need) { found.hooked = true; state.salvage = null; }
        return;
      }
      found.progress = Math.min(1, job.t / job.need);
      found.working = true;
      state.digging = found;
      if (job.t >= job.need) { state.salvage = null; raise(found); }
    }

    function cast(x, y, charge = 0) {
      if (shooBoarder(x, y)) return true;
      if (state.haul) return false;
      if (state.reel || state.wrecked > 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      // With the float out and nothing biting, a click well away from it winds it back in.
      if (state.line) return state.line.phase === "waiting" && state.line.elapsed > 0.5 && Math.hypot(x - state.line.x, y - state.line.y) > 90 ? interact("reelIn") : fish();
      if (state.salvage) { const egg = state.salvage.egg && state.eggSites.find((one) => one.id === state.salvage.id); if (egg) egg.rise = 0; state.salvage = null; return true; }
      if (wormStruck(x, y)) { signal("cast", "", { x, y, species: "abyssworm" }); return true; }
      if (hookEgg(x, y, 40)) return true;
      if (lanternStruck(x, y)) return true;
      if (frogNear(x, y, 20)) return refuse(state.level >= HARPOON_LEVEL ? "Too much frog for a line · harpoon it" : "Too much frog for a line · net the small ones", { x, y });
      charge = clamp(Number(charge) || 0, 0, 1);
      const maxRange = tackle().reach * (1 + 0.35 * charge);
      const target = chooseTarget(x, y, maxRange);
      const point = { x, y };
      if (target && species[target.species].boss) {
        if (!target.asleep) return refuse("A line will not hold it. Press 3 for the gun and click to fire.", { x: target.x, y: target.y });
        if (target.sealed) return refuse("It will not wake. Whatever holds the way here still stands.", { x: target.x, y: target.y, sealed: true });
        signal("cast", "", { x: target.x, y: target.y, species: target.species });
        return provoke(target, true);
      }
      if (target?.chief) {
        signal("cast", "", { x: target.x, y: target.y, species: target.species });
        return hookChief(target);
      }
      if (!target && (hookSunk(x, y) || hookEgg(x, y, 70))) return true;
      const bait = state.bait[state.equippedBait] > 0 ? state.equippedBait : "none";
      let drawn;
      if(!target){
        const b=state.boat,range=distance(point,b);
        // A distant click sets the bearing. Rod and charge still limit how far the float travels.
        const d=clamp(range,38,maxRange),a=range?Math.atan2(y-b.y,x-b.x):b.angle;
        x=b.x+Math.cos(a)*d;y=b.y+Math.sin(a)*d;
        if(solidAt(x,y,2)||state.islands.some(isle=>Math.hypot(isle.x-x,isle.y-y)<islandR(isle)))
          return refuse("Cast into water",{x,y,reason:"range"});
        drawn=drawCatch(x,y,bait);
        if(!drawn)return refuse("No fish here",{x,y});
      }
      const id=target?.species ?? drawn.id, data=species[id];
      if(heavy(data)&&state.level>=HARPOON_LEVEL&&["rod-flintjaw","rod-narwhal","relic-xuanwu-rod"].includes(state.worn.rod)){
        const pair=hasSet(state,sets[2]);
        target.tiredUntil=state.time+(pair?30:18);
        target.windLeft=pair?.15:state.worn.rod==="rod-flintjaw"?.35:.2;
        signal("notice","Tired · switch to harpoon (2) within "+(pair?30:18)+"s",{x,y});
        return true;
      }
      if (heavy(data)) return refuse(state.level >= HARPOON_LEVEL ? "Too heavy for a line. Press 2 for the harpoon." : "Too heavy for a line. The harpoon comes at level " + HARPOON_LEVEL + ".", { x: target.x, y: target.y });
      if (target) { const far = (target.level || data.level || 1) - state.level; if (far > 15) return refuse("Too strong for this rod · it is " + far + " levels above you", { x: target.x, y: target.y }); }
      if (bait !== "none") state.bait[bait]--;
      const wait=target?3.4+random()*3.4:4.6+random()*6;
      state.line = {
        x: target?.x ?? x, y: target?.y ?? y, phase: "waiting", depth: 0.48, elapsed: 0,
        targetId: target?.id ?? "water/"+(++eventSeq), species: id, bait, rod: state.equippedRod,
        ...(!target ? {water:true,salt:Math.floor(random()*4294967296)} : {}),
        charge, biteAt: Math.max(3,wait-.3*charge-(bait!=="none" && bait===data.bait ? .9 : 0)),
        biteWindow: data.rare ? 2 : 2.6,
      };
      signal("cast", "", { x: state.line.x, y: state.line.y, species: target?.species ?? null });
      return true;
    }

    function maintainLine(dt) {
      const line = state.line;
      if (!line) return;
      if (line.phase === "winding") {
        const off = distance(line, state.boat), step = Math.max(260, off * 3) * dt;
        if (off <= step + 24) { state.line = null; return; }
        line.x += (state.boat.x - line.x) / off * step;
        line.y += (state.boat.y - line.y) / off * step;
        return;
      }
      const target = line.water ? line : entities.get(line.targetId);
      if (!line.water && !visible(target)) return endLine("The shadow disappeared", "gone");
      line.elapsed += dt;
      if (!line.water) placeLine(target);
      // Hooked: from here the line is in `maintainReel`'s hands.
      if (line.phase === "towing") return;
      if (distance(target, state.boat) > tackle().reach * (1 + 0.35 * (line.charge || 0)) + 115) {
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
      // Early clicks leave the float alone and cannot spawn extra fish.
      if (line.phase !== "bite") return false;
      const target = line.water ? hookWater(line) : entities.get(line.targetId);
      if (!visible(target)) return endLine("The shadow disappeared", "gone");
      const age = line.elapsed - line.biteAt;
      const quality = clamp(1 - Math.abs(age - 0.15) / line.biteWindow, 0, 1);
      {
        const far = (target.level || species[target.species].level || 1) - state.level;
        if (far > 15) { scare(target, 4); return endLine("Too strong for this rod · it is " + far + " levels above you", "refuse"); }
      }
      spill(target);
      if (target.radiant) radiantNote("hooked", target);
      return startReel(target, quality, line.rod ?? state.equippedRod);
    }

    // Hooking or spearing a young one brings its alpha, if it has one and it has not already done this once.
    function rouse(target) {
      const guard = target.age === "baby" && target.leader ? entities.get(target.leader) : null;
      if (!guard || !guard.visible || guard.age !== "alpha" || guard.rammed || guard.ram) return;
      guard.ram = true;
      guard.ramUntil = state.time + 9;
      signal("charge", "The big " + species[guard.species].name + " is coming for the boat", { x: guard.x, y: guard.y, species: guard.species });
    }
    const {reelPlan, startReel, reel, maintainReel} = globalThis.HushBreach.create({
      state, species, entities, rig, perks, tackle, huntLuck, distance, inFrenzy, random, clamp, signal,
      rouse, stopSprint, bolt, land, RADIANT_BEATS, pairBonus: () => hasSet(state, sets[1])
    });

    function bolt(message, reason = "bolt") {
      const now = state.reel;
      if (!now) return false;
      const target = entities.get(now.id), data = species[now.species];
      state.reel = null;
      if (target && target.radiant) endRadiant("lost", false);
      // It stays where the fight left it instead of swimming all the way home, and it does not come up again soon.
      if (target) { target.baseX = target.goalX = target.x; target.baseY = target.goalY = target.y; }
      endLine(message, reason);
      if (target && target.visible) { scare(target, 6); target.restUntil = state.time + 8; }
      if (data.fierce && target && reason === "bolt") damage(Math.round((2 + data.fierce * 2) * (target.mark ? MARK_HARM : 1)), target, "The " + data.name + " snapped at the hull as it went");
      return false;
    }
    function endLine(message, reason) {
      const line = state.line;
      if (!line) return false;
      const target = entities.get(line.targetId);
      if (target?.waterCatch) releaseWater(target);
      else if (species[line.species].rare) {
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
    function land(target, quality, quiet = false, {gift,bonus=0}={}) {
      const data = species[target.species];
      const grownAs = target.age, mutant = target.strain || 0;
      if (target.waterCatch) releaseWater(target);
      else if (data.rare || data.legend || data.boss || target.radiant) mark(target);
      else {
        target.visible = false;
        target.shown = 0;
        target.tiredUntil = 0;
        const ground = isGround(biomeAt(target.x, target.y), Math.hypot(target.x, target.y));
        target.starts = state.time + (ground ? (heavy(data) ? 95 : 45) : LANDED_AWAY);
        restock.set(target.id, target.starts);
        if (target.age === "alpha") target.age = undefined;
        target.strain = undefined;
      }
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
      if(gift){state.materials[gift]++;gained.push([gift,1]);}
      // A mutant is worth half as much again.
      const strain = mutant;
      if (data.material) {
        // The young give half (never nothing), the alpha double, and a mutant half as much again on top.
        const age = grownAs === "baby" ? Math.max(1, Math.floor(data.amount / 2)) : grownAs === "alpha" ? data.amount * 2 : data.amount;
        let amount = strain ? Math.ceil(age * 1.5) : age;
        if(!quiet && data.material==="plate" && ["basket","relic-reefcolossus-rod"].includes(state.worn.rod)){
          state.plates+=amount;amount+=Math.floor(state.plates/10);state.plates%=10;
        }
        state.materials[data.material] += amount;
        gained.push([data.material, amount]);
      }
      const shiny = Boolean(target.shiny);
      if (shiny) {
        state.materials.glimmer += 1;
        gained.push(["glimmer", 1]);
        target.shiny = false;
        marks.add(target.id + "/shiny");
      }
      // A pearl now and then, for a companion with a nose for them.
      if (perks().pearl && random() < perks().pearl) {
        state.materials.pearl += 1;
        const had = gained.find((pair) => pair[0] === "pearl");
        if (had) had[1] += 1; else gained.push(["pearl", 1]);
      }
      // Something worth keeping a piece of: a legend, an alpha, anything big. (Sleepers are shot, not landed: `wound`.)
      const big = grownAs === "alpha" || target.size >= 140 || (grownAs !== "baby" && data.size >= 140);
      const trophy = !quiet && (big || data.legend || data.boss) ? giveTrophy(target.species) : undefined;
      if (data.legend) marks.add("legend:" + target.species);
      // With its leader taken, a group breaks up.
      for (const other of entities.values()) if (other.leader === target.id) { other.leader = null; other.alarm = Math.max(other.alarm, 3.2); other.dart = 0; }
      // What it is worth: more the higher its level, less each time the same species is landed again (down to a
      // floor by the tenth), a fifth of everything for one five or more levels under the player.
      const level = target.level || data.level || 1;
      const worth = (4 + data.requiredRod * 3) * (grownAs === "alpha" ? 2 : grownAs === "baby" ? 0.5 : 1) * (inFrenzy(target) ? 1.5 : 1) *
        (1 + XP_PER_LEVEL * level) * varietyOf(state.caught[target.species] - 1) * (target.mark ? MARK_XP : 1);
      const xp = gainXp(xpFor(Math.round(worth) + (first ? 20 : 0) + (shiny ? 30 : 0) + (data.rare ? 10 : 0) + (strain ? 8 : 0), level));
      // A marked one gives up its mark's own drop, and is an ordinary animal after that.
      const branded = target.mark || null, called = target.name;
      let crowns = bonus;
      state.credits+=bonus;
      if (branded) {
        markDrop(target);
        if (target.paid.gained) gained.push(...target.paid.gained); else crowns += target.paid.crowns;
        target.mark = target.name = undefined;
      }
      if (state.wager && !quiet) state.wager.mine++;
      if (!quiet) errandCatch(target);
      // A radiant: glimmer, crowns, experience, one thing for the wheel, and that very animal as a pal.
      let reward;
      if (target.radiant) {
        const pay = Math.max(40, Math.round((data.value || 8) * RADIANT_PAY));
        state.credits += pay;
        state.materials.glimmer += RADIANT_GLIMMER;
        gained.push(["glimmer", RADIANT_GLIMMER]);
        const bonus = gainXp(xpFor(RADIANT_XP, level));
        const things = Object.keys(itemById).filter((key) => itemById[key].kind !== "bait"), thing = things[Math.floor(random() * things.length)];
        const got = thing && giveItem(thing, 1) ? thing : null;
        let pet = null;
        reward = { crowns: pay, glimmer: RADIANT_GLIMMER, xp: bonus, item: got, pet };
        state.offer = pet ? { kind: "radiant", pet, name: pet.name, species: target.species } : null;
        const was = state.radiant;
        if (was && was.id === target.id) { state.radiant = null; radiantIn = RADIANT_EVERY[0] + random() * (RADIANT_EVERY[1] - RADIANT_EVERY[0]); }
        target.radiant = false;
        if (target.wasTemper) target.temper = target.wasTemper;
        signal("radiant", "", { stage: "caught", id: target.id, species: target.species, x: target.x, y: target.y, reward, pet, full: false });
        // (That one is with the boat now, or gone: it is not seen again where it was.)
        mark(target);
      }
      const result = { radiant: Boolean(reward), reward, x: target.x, y: target.y, species: target.species, quality, first, shiny, gained, total: state.caught[target.species], xp, level: target.level || 1, strain, age: grownAs || "adult", size: target.size, big, trophy,
        mark: branded, name: called, crowns };
      if (quiet) return result;
      signal("catch", data.name + " caught", result);
      return true;
    }

    function refuse(message, extra) {
      signal("notice", message, extra);
      return false;
    }

    // ---- items and buffs -----------------------------------------------------------------------------------------
    const buffOf = (id) => state.buffs.find((one) => one.id === id) || null;
    // How many of a thing are aboard (a bait's count is the bait tin's).
    const itemCount = (id) => (itemById[id]?.kind === "bait" ? state.bait[id] || 0 : state.items[id] || 0);
    // Put a thing on the quick wheel if it is not there and a slot is free.
    function slotFor(id) {
      if (state.quick.includes(id)) return;
      const free = state.quick.indexOf(null);
      if (free >= 0) state.quick[free] = id;
    }
    // Take `n` of a thing aboard: as many as there is room for. Returns how many were taken.
    function giveItem(id, n = 1) {
      const row = itemById[id];
      if (!row) return 0;
      if (row.kind === "bait") { state.bait[id] += n; slotFor(id); return n; }
      const took = Math.min(n, stackMost(row) - state.items[id]);
      if (took > 0) { state.items[id] += took; slotFor(id); }
      return Math.max(0, took);
    }
    // Something found adrift, in a chest or on the bed: one of the things a player of this level could brew (or a little
    // better), never a bait. Returns [id, n] or null if there was no room for it.
    function looseItem(odds) {
      if (random() >= odds) return null;
      const pool = ITEM_LIST.filter((row) => row.kind !== "bait" && row.level <= state.level + 3);
      const row = pool[Math.floor(random() * pool.length)];
      return giveItem(row.id, 1) ? [row.id, 1] : null;
    }
    function startBuff(id) {
      const row = itemById[id], had = buffOf(id);
      if (had) had.t = had.max = row.seconds;
      else state.buffs.push({ id, t: row.seconds, max: row.seconds });
      equipment.invalidate();
      if (row.boost) syncHull();
      if (!had) signal("buff", row.name, { id, on: true, name: row.name, seconds: row.seconds, x: state.boat.x, y: state.boat.y });
    }
    function endBuff(id, why) {
      const at = state.buffs.findIndex((one) => one.id === id);
      if (at < 0) return;
      state.buffs.splice(at, 1);
      equipment.invalidate();
      if (itemById[id].boost) syncHull();
      signal("buff", "", { id, on: false, name: itemById[id].name, why, x: state.boat.x, y: state.boat.y });
    }
    // The boss or chief being fought just now, if it is within `reach`.
    function foeInReach(reach) {
      const foe = state.boss?.stage === "fight" ? entities.get(state.boss.id) : state.foe ? entities.get(state.foe.id) : null;
      return foe && foe.visible && fighting(foe) && distance(foe, state.boat) <= reach ? foe : null;
    }
    let hornAt = 0, lampOn = 0, chumAt = 0;
    function useItem(id) {
      const row = itemById[id], boat = state.boat;
      if (!row) return false;
      // A bait goes on the hook, as it always has; nothing is used up until a cast.
      if (row.kind === "bait") {
        if (!state.bait[id]) return refuse("You're out of " + row.name);
        state.equippedBait = id;
        signal("use", row.name, { id, name: row.name, kind: row.kind, left: state.bait[id], x: boat.x, y: boat.y });
        return true;
      }
      if (!(state.items[id] > 0) || state.use.cool > 0 || state.wrecked > 0 || state.sinking || state.spoils) return false;
      if (id === "tar" && boat.hull >= boat.maxHull) return refuse("The hull is whole. The tar can wait.", { id });
      if (id === "kit") {
        if (boat.hull >= boat.maxHull) return refuse("The hull is whole. Keep the kit.", { id });
        boat.hull = boat.maxHull;
        state.items.kit--; state.use.cool = USE_COOL;
        signal("use", row.name, { id, name: row.name, kind: row.kind, left: state.items.kit, x: boat.x, y: boat.y });
        signal("notice", "Hull made good", { x: boat.x, y: boat.y });
        return true;
      }
      if (id === "treat" && !state.companion) return refuse("There is no one swimming with you to give it to.", { id });
      if (id === "horn") {
        if (state.time < hornAt) return refuse("The horn has not got its breath back.", { id, left: hornAt - state.time });
        const foe = foeInReach(row.reach);
        if (!foe) return refuse("There is nothing here to startle.", { id });
        // It stops what it was doing, and what it had begun on the water goes with it.
        foe.stagger = Math.max(foe.stagger || 0, row.stagger);
        foe.attack = null;
        foe.combo = null;
        for (const h of state.hazards) if (h.from === foe.id) h.gone = true;
        hornAt = state.time + row.cooldown;
        signal("horn", "", { x: boat.x, y: boat.y, target: foe.id, species: foe.species, seconds: row.stagger });
      } else startBuff(id);
      // A fizz gives a share of the breath back at once, and a winded paddler his wind if that is enough.
      if (row.energy) {
        const run = state.sprint;
        run.energy = Math.min(run.max, run.energy + run.max * row.energy);
        if (run.energy >= run.max * SPRINT_BACK) run.spent = false;
      }
      state.items[id]--;
      state.use.cool = USE_COOL;
      signal("use", row.name, { id, name: row.name, kind: row.kind, left: state.items[id], x: boat.x, y: boat.y });
      return true;
    }
    // Brewed at any port, from what the hold has: `interact("brew", id)`.
    function brew(id) {
      const row = itemById[id];
      if (!row || !row.recipe) return false;
      if (!atPort()) return refuse("That is made at a port.", { id });
      if (state.level < row.level) return refuse(row.name + " is made from level " + row.level + ".", { id, level: row.level });
      if (state.items[id] >= stackMost(row)) return refuse("You have all the " + row.name + " the boat will carry.", { id, max: stackMost(row) });
      const short = Object.entries(row.recipe).find(([material, n]) => state.materials[material] < n);
      if (short) return refuse("Not enough " + materials[short[0]].name.toLowerCase() + " for " + row.name + ".", { id, material: short[0] });
      for (const [material, n] of Object.entries(row.recipe)) state.materials[material] -= n;
      giveItem(id, 1);
      signal("brew", row.name, { id, name: row.name, count: state.items[id], x: state.boat.x, y: state.boat.y });
      return true;
    }
    // `interact("quick", "slot=id")`: put a thing in a slot of the wheel ("slot=" empties it). One already on the wheel
    // changes places with what was there.
    function setQuick(text) {
      const [slotText, id = ""] = String(text ?? "").split("="), slot = Number(slotText);
      if (!Number.isInteger(slot) || slot < 0 || slot >= QUICK_SLOTS || (id && !itemById[id])) return false;
      const was = state.quick[slot], from = id ? state.quick.indexOf(id) : -1;
      if (from >= 0 && from !== slot) state.quick[from] = was;
      state.quick[slot] = id || null;
      signal("quick", "", { slot, id: id || null, quick: [...state.quick] });
      return true;
    }
    // Every step: the wait between uses, the buffs' clocks, and what each buff does while it lasts.
    function maintainItems(dt) {
      const boat = state.boat, use = state.use;
      use.cool = use.cool - dt > 1e-6 ? use.cool - dt : 0;
      use.horn = Math.max(0, hornAt - state.time);
      lampOn = 0;
      for (const one of [...state.buffs]) {
        const row = itemById[one.id];
        one.t -= dt;
        // Tar goes on steadily: the whole of its share over its whole time, whatever else is happening.
        if (row.heal && state.wrecked <= 0 && boat.hull > 0) boat.hull = Math.min(boat.maxHull, boat.hull + boat.maxHull * row.heal / row.seconds * dt);
        if (one.id === "lampoil") lampOn = row.radius;
        // Chum: twice a second everything plain within reach is called up and in toward the boat.
        if (one.id === "chum" && state.time >= chumAt) {
          chumAt = state.time + 0.5;
          for (const list of [state.schools, state.creatures]) for (const item of list) {
            const data = species[item.species];
            if (!item.visible || !data.role || data.rare || data.legend || item.chief || item.mark || distance(item, boat) > row.radius) continue;
            item.lured = state.time + 1.2;
            item.wanderIn = 2;
            item.nap = item.hide = 0;
            const a = item.phase * 7 + state.time * 0.3, r = 70 + (item.phase * 37 % 1) * 70;
            item.goalX = boat.x + Math.cos(a) * r;
            item.goalY = boat.y + Math.sin(a) * r;
          }
        }
        if (one.t <= 0) endBuff(one.id, "spent");
      }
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

    // What came out of the chest is given at once. Something already owned turns into crowns and glimmer.
    function grantSpoil(entry) {
      const item = { id: entry.id, name: entry.name, text: entry.text, slot: entry.slot, rarity: entry.rarity, kind: entry.kind };
      const twice = () => {
        const [crowns, glimmer] = DUPLICATE[entry.rarity];
        state.credits += crowns;
        state.materials.glimmer += glimmer;
        Object.assign(item, { duplicate: true, crowns, gained: [["glimmer", glimmer]] });
      };
      if (entry.kind === "relic") {
        if (state.relics.includes(entry.id)) twice();
        else {
          state.relics.push(entry.id);
          // It goes on at once if nothing is worn there; otherwise it waits in the kit to be put on.
          if (!state.worn[entry.slot]) { equipment.wear(entry.slot, entry.id); item.worn = true; syncHull("add"); }
        }
      } else if (entry.kind === "boat") {
        if (state.boats[entry.id]) twice(); else state.boats[entry.id] = true;
      } else if (entry.kind === "gun") {
        if (state.gunMods.includes(entry.id)) twice(); else {
            state.gunMods.push(entry.id); state.hardware.push(entry.id);
            const slot=parts[entry.id].slot;
            if(!state.installed[slot])state.installed[slot]=entry.id;
          }
      } else {
        item.gained = [];
        for (const [key, n] of Object.entries(entry.stats)) {
          if (key === "crowns") { state.credits += n; item.crowns = n; }
          else { state.materials[key] += n; item.gained.push([key, n]); }
        }
      }
      return item;
    }

    function lampList() { return Array.from({ length: Math.min(LAMPS, state.lamps + 1) }, (_, i) => lampSpot(i)); }
    function interact(action, id) {
      const data = Object.hasOwn(species, id) ? species[id] : null;
      switch (action) {
        case "cancelLine":
          return endLine("Line reeled in", "reeled");
        case "reelIn": {
          // Nothing biting: wind it in and try another spot. The bait comes back, and nothing is frightened.
          const line = state.line;
          if (!line || state.reel || line.phase === "towing" || line.phase === "winding") return false;
          if (line.phase === "waiting" && line.bait !== "none") state.bait[line.bait]++;
          // The float is wound back to the boat where it can be seen coming.
          line.phase = "winding";
          signal("notice", "Line reeled in", { x: line.x, y: line.y });
          return true;
        }
        case "buyItem": {
          const row = itemById[id];
          if (!row?.price) return false;
          if (!atPort()) return refuse("That is sold at a port.", { id });
          if (state.items[id] >= stackMost(row)) return refuse("You have all the " + row.name + "s the boat will carry.", { id });
          if (state.credits < row.price) return refuse(row.name + " costs " + row.price + " crowns.", { id });
          state.credits -= row.price;
          giveItem(id, 1);
          signal("notice", row.name + " aboard", { x: state.boat.x, y: state.boat.y });
          return true;
        }
        case "identify":
          return identify(id);
        case "selectBait":
          if (!Object.hasOwn(baits, id)) return false;
          if (id !== "none" && !state.bait[id]) return refuse("You're out of " + baits[id].name);
          state.equippedBait = id;
          return true;
        case "buyRod":
        case "craftSlot":
        case "buyPart":
        case "fitPart": {
          if(!atPort()||state.line||state.haul||state.sinking)return false;
          if(action==="craftSlot"){
            const job=slotWork.find(x=>x.id===id),cost=job?.costs[state.work[id]];
            if(!cost||!pay(cost))return false;
            state.work[id]++;
          }else if(action==="buyRod"){
            const r=shopRods.find(x=>x.id===id);
            if(!r||r.merchant||state.level<r.level||state.rodCase.includes(id)||!pay({credits:r.price}))return false;
            state.rodCase.push(id);equipment.wear("rod", id);
          }else if(action==="buyPart"){
            const p=shopParts.find(x=>x.id===id);
            if(!p||state.level<p.level||state.hardware.includes(id)||!pay({credits:p.price}))return false;
            state.hardware.push(id);
          }else if(partSlots.includes(id)){
            delete state.installed[id];
          }else{
            if(!state.hardware.includes(id)||!fitsGun(state.installed,parts[id]))return false;
            state.installed[parts[id].slot]=id;
          }
          signal("purchase","Outfit updated");
          return true;
        }
        case "harvest":
          if (!data || !state.inventory[id] || !data.material) return false;
          state.inventory[id]--;
          state.credits += data.salvage;
          signal("harvest", "+" + data.salvage + " crowns", { species: id });
          return true;
        // With the chests up and no id, `tame` is the one try at talking the fallen boss round; with a species id it
        // is the old word for `befriend`.
        // The radiant: "now" calls one up near the boat (for testing); "keep" takes the one just landed as the
        // swimming companion, "later" leaves it in the roster.
        case "radiant": {
          if (id === "now") { if (state.radiant) endRadiant(null, false); return callRadiant(true); }
          const offer = state.offer;
          if (!offer || offer.kind !== "radiant" || (id !== "keep" && id !== "later")) return false;
          state.offer = null;
          if (id === "keep") {
            state.companion = "pet:" + offer.pet.id;
            state.escort = [];
            syncHull();
            signal("companion", "", { species: offer.species, pet: offer.pet, id: state.companion, x: state.boat.x, y: state.boat.y });
          }
          return true;
        }
        case "tame":
          if (id === undefined || id === null || id === "") {
            const loot = state.spoils;
            if (!loot?.tame || loot.tame.done) return false;
            // (No try is spent on it while there is no room for another pal.)
            if (state.friends.length + state.pets.length >= PAL_SLOTS) return refuse("There is no room for another pal: " + PAL_SLOTS + " is all the boat can keep.", { full: true, slots: PAL_SLOTS });
            loot.tame.done = true;
            loot.tame.ok = random() < loot.tame.chance;
            if (!loot.tame.ok) {
              signal("tame", the(species[loot.boss]) + " would not be talked round", { ok: false, boss: loot.boss, chance: loot.tame.chance, x: state.boat.x, y: state.boat.y });
              return true;
            }
            let pet = null;
            do pet = petOf(loot.boss, Math.floor(random() * 4294967296)); while (state.pets.some((one) => one.id === pet.id));
            state.pets.push(pet);
            loot.tame.pet = pet;
            // With nobody swimming at the quarter, it takes the place at once.
            if (!state.companion) { state.companion = "pet:" + pet.id; syncHull(); }
            signal("tame", pet.name + " will come with you", { ok: true, pet, boss: loot.boss, chance: loot.tame.chance, companion: state.companion === "pet:" + pet.id, x: state.boat.x, y: state.boat.y });
            return true;
          }
        // falls through
        case "befriend":
          if (!data || !state.inventory[id] || state.tamed[id] || !globalThis.HushWorld.canBefriend(id)) return false;
          if (state.friends.length + state.pets.length >= PAL_SLOTS) return refuse("There is no room for another pal: " + PAL_SLOTS + " is all the boat can keep.", { full: true, slots: PAL_SLOTS, species: id });
          state.inventory[id]--;
          state.tamed[id] = true;
          if (!state.friends.includes(id)) state.friends.push(id);
          if (!state.companion) { state.companion = id; syncHull(); }
          signal("befriend", "", { species: id, x: state.boat.x, y: state.boat.y, companion: state.companion === id });
          return true;
        // `companion` sets who swims with the boat ("" for no one); `fleet` is the old name and toggles.
        case "companion":
        case "fleet": {
          // "next" and "prev" step through no one, every friend, every tamed boss, and round again.
          if (action === "companion" && (id === "next" || id === "prev")) {
            const ring = [null, ...state.friends, ...state.pets.map((one) => "pet:" + one.id)];
            const at = Math.max(0, ring.indexOf(state.companion));
            id = ring[(at + (id === "next" ? 1 : ring.length - 1)) % ring.length];
            if (ring.length < 2) return false;
          }
          const next = id === null || id === undefined || id === "" || (action === "fleet" && id === state.companion) ? null : id;
          // A befriended species, or a tamed boss: "pet:<id>".
          const pet = petBy(next);
          if (next && !pet && !state.friends.includes(next)) return false;
          if (next === state.companion) return true;
          state.companion = next;
          syncHull();
          signal("companion", "", { species: pet ? pet.boss : next, pet: pet || undefined, id: next, x: state.boat.x, y: state.boat.y });
          return true;
        }
        // What the companion is told to do: a name sets it, no name goes to the next one round.
        case "order":
          return setOrder(id === undefined || id === null || id === "" ? ORDER_NAMES[(ORDER_NAMES.indexOf(state.order) + 1) % ORDER_NAMES.length] : String(id));
        // A carrier bird's parcel has come down at "x,y" (the renderer says where).
        case "gift":
          return dropGift(id);
        // The wanderer in hail: no id takes what it offers, "no" waves it off.
        case "hail":
          return hail(id === "no" ? "no" : "yes");
        case "errand":
          return id === "drop" ? dropErrand("drop", "") : takeErrand();
        case "dismiss":
          return dismiss(id);
        case "dash":
          return dash();
        // Fast paddling: "on" while Shift is held, "off" when it is let go.
        case "sprint":
          return sprint(id === "on" || id === true || id === 1);
        // Items: use one, brew one at a port, put one on the quick wheel ("slot=id").
        case "use":
          return useItem(id);
        case "brew":
          return brew(id);
        case "quick":
          return setQuick(id);
        // Let a pal go, to make room: a befriended species (it can be befriended again from the hold) or "pet:<id>".
        case "release": {
          const pet = petBy(id);
          if (pet) state.pets = state.pets.filter((one) => one !== pet);
          else if (state.friends.includes(id)) { state.friends = state.friends.filter((one) => one !== id); state.tamed[id] = false; }
          else return false;
          if (state.companion === id) { state.companion = null; syncHull(); }
          signal("release", "", { id, species: pet ? pet.boss : id, pet: pet || undefined, x: state.boat.x, y: state.boat.y });
          return true;
        }
        case "wear": {
          // An owned item's id puts it on; "slot=" takes that slot off.
          const text = String(id ?? "");
          if (text.endsWith("=")) {
            const slot = text.slice(0, -1);
            if (!FORGE_SLOTS.includes(slot)) return false;
            equipment.wear(slot, null);
          } else {
            // A forged piece or a relic: whichever it is, it has to be owned.
            const item = state.rodCase.includes(text) ? rodStock[text] : state.forged.includes(text) ? forgeById[text] : state.relics.includes(text) ? relicById[text] : null;
            if (!item) return false;
            equipment.wear(item.slot, item.id);
          }
          syncHull();
          return true;
        }
        // The chests a boss leaves: "0", "1" or "2" opens that one (and only one may be opened); "done" puts them away.
        case "spoil": {
          const loot = state.spoils;
          if (!loot) return false;
          if (id === "done") {
            if (loot.picked === null) return false;
            state.spoils = null;
            return true;
          }
          if (loot.picked !== null || !/^\d$/.test(String(id)) || Number(id) >= loot.chests) return false;
          loot.picked = Number(id);
          loot.item = grantSpoil(spoilAt(loot.boss, random(), loot.top || 1));
          // Under the prize, more often than not, something from its stores: a thing to use, and tar for the hull.
          loot.extras = [looseItem(0.6), giveItem("tar", 1) ? ["tar", 1] : null].filter(Boolean);
          signal("spoil", loot.item.name, { item: loot.item, boss: loot.boss, chest: loot.picked, extras: loot.extras, x: state.boat.x, y: state.boat.y, kind: "chest", from: loot.boss,
            loot: [{ id: loot.item.id || loot.item.name, n: 1, kind: "spoil", name: loot.item.name }], label: loot.item.name.length > LABEL_MOST ? loot.item.name.slice(0, LABEL_MOST - 1) + "\u2026" : loot.item.name });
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
          equipment.wear(item.slot, item.id);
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
        case "strike":
          return strike();
        case "cut":
          return endHaul(false, "cut", "You cut the rope");
        case "setTool":
          // (Not with something on the iron.)
          if (state.haul) return false;
          state.tool = id === "gun" ? "gun" : id === "net" && state.level >= NET_LEVEL ? "net" : id === "harpoon" && state.level >= HARPOON_LEVEL ? "harpoon" : "rod";
          return true;
        case "stalker": {
          if (id === "off") { dropStalker(""); return true; }
          return !stalkOne && startStalker();
        }
        case "arm": {
          if (id === "" || id == null) { state.armId = ""; return true; }
          if (!state.arms.includes(id)) return false;
          state.armId = id;
          signal("armSwap", "", { arm: id, x: state.boat.x, y: state.boat.y });
          return true;
        }
        case "forgeArm": {
          const arm = armById[id];
          if (!arm || arm.secret || state.arms.includes(id)) return false;
          const animal = species[arm.from];
          if (!state.dockAt) return refuse("Build it at a port");
          if (state.level < arm.level) return refuse(arm.name + " comes at level " + arm.level);
          if (arm.parent && !state.arms.includes(arm.parent)) return refuse("Build the " + armById[arm.parent].name + " first");
          if (!(state.caught?.[arm.from] > 0)) return refuse("Catch " + (animal ? "a " + animal.name : "the animal") + " first");
          if (!pay(arm.cost)) return refuse("Not enough for the " + arm.name);
          state.arms.push(id);
          state.armId = id;
          signal("craft", arm.name + " is built", { x: state.boat.x, y: state.boat.y, kind: "arm", id });
          return true;
        }
        case "forgeHarpoon": {
          // The next iron on the ladder, at any port.
          const at = HARPOONS.findIndex((h) => h.id === state.harpoonId), next = HARPOONS[at + 1];
          if (!next) return false;
          if (!state.dockAt) return refuse("Forge it at a port");
          if (state.level < next.level) return refuse(next.name + " comes at level " + next.level);
          if (!pay(next.cost)) return refuse("Not enough for the " + next.name);
          state.harpoonId = next.id;
          signal("craft", next.name + " · reach " + next.reach + " · pull x" + next.pull, { x: state.boat.x, y: state.boat.y, kind: "harpoon", id: next.id });
          return true;
        }
        case "gunMode": {
          const at = GUN_MODE_ORDER.indexOf(state.gunMode), n = GUN_MODE_ORDER.length;
          const to = id === "next" ? GUN_MODE_ORDER[(at + 1) % n] : id === "prev" ? GUN_MODE_ORDER[(at + n - 1) % n] : id;
          if (!GUN_MODE_ORDER.includes(to)) return false;
          state.gunMode = to;
          signal("gunMode", "", { mode: to, name: GUN_MODES[to].name, x: state.boat.x, y: state.boat.y });
          return true;
        }
        case "hatch": {
          const egg = state.eggs.find((e) => e.id === id);
          return egg ? hatchEgg(egg) : false;
        }
        case "useBoat":
          if (!state.boats[id] || state.boatId === id) return false;
          if (!atPort()) return refuse("Change boats at a port");
          { const whole = state.boat.hull / state.boat.maxHull; launch(id); state.boat.hull = clamp(Math.floor(state.boat.maxHull * whole), 1, state.boat.maxHull); }
          signal("purchase", boats.byId[id].name + " launched");
          return true;
        case "wearDeco":
          if (!state.decos[id]) return false;
          state.wearing[id] = !state.wearing[id];
          return true;
        case "buyDeco": {
          const deco = boats.decos[id];
          if (!deco || state.decos[id]) return false;
          if (!pay(deco.cost)) return refuse("Not enough glimmer. Shiny catches, chests, wagers and boss spoils give it.");
          state.decos[id] = state.wearing[id] = true;
          signal("purchase", deco.name + " fitted");
          return true;
        }
        case "buyBoat": {
          const boat = boats.byId[id];
          if (!boat || state.boats[id]) return false;
          if (boat.spoil) return refuse("The " + boat.name.replace(/^The /, "") + " cannot be built. A boss has to give it up.");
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
          questTick("sell", id);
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
          if (id === "rod") return refuse("Choose a rod in the tackle room.");
          if (state.level < (level.level || 1)) return refuse("Needs level " + level.level);
          if (!pay(level.cost)) return refuse("You need more materials or crowns");
          state.gear[id]++;
          if (id === "keel" || id === "draft") syncHull("add");
          signal("purchase", level.name + " fitted");
          return true;
        }
        case "repair": {
          const cost = getRepairCost();
          if (state.boat.hull >= state.boat.maxHull) return false;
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
      const data = {
        version: 1, rev: 2, seed, rng, lampRest, challenges: state.challenges, echoes: state.echoes, echo: echo && !state.slain[echo.id] ? echo.lampNo : null, time: state.time, boat: { ...state.boat }, eventSeq, charted: [...charted],
        spoils: state.spoils ? { ...state.spoils, tame: state.spoils.tame && { ...state.spoils.tame } } : null,
        frogsCaught: state.frogsCaught,
        gunMode: state.gunMode, harpoonId: state.harpoonId, lamps: state.lamps, lampStage: state.lampStage, story: { step: state.story.step, afterLamp: state.story.afterLamp, haul: state.story.haul, chapter: state.story.chapter }, arms: [...state.arms], armId: state.armId, eggs: state.eggs.map((e) => ({ ...e })),
        gear: { ...state.gear }, equippedRod: state.equippedRod,
        inventory: { ...state.inventory }, materials: { ...state.materials },
        bait: { ...state.bait }, equippedBait: state.equippedBait, credits: state.credits,
        seen: { ...state.seen }, known: { ...state.known }, tamed: { ...state.tamed },
        companion: state.companion, shelved: state.shelved, friends: [...state.friends], forged: [...state.forged], worn: { ...state.worn }, trophies: { ...state.trophies },
        relics: [...state.relics], gunMods: [...state.gunMods],
        hardware:[...state.hardware], installed:{...state.installed}, rodCase:[...state.rodCase], work:{...state.work}, plates:state.plates, slain: { ...state.slain },
        pets: state.pets.map((one) => ({ ...one, traits: [...one.traits] })), order: state.order,
        // (`marks` below is the voyage's own record of what is done; the chart's marks are saved as `pins`.)
        pins: state.marks.map((pin) => ({ ...pin })), blessing: state.blessing ? { key: state.blessing.key, left: state.blessing.left } : null,
        passenger: state.passenger ? { ...state.passenger } : null,
        allies: state.allies.map((one) => ({ id: one.id, kind: one.kind, species: one.species, name: one.name, level: one.level, hp: Math.round(one.hp) })),
        items: { ...state.items }, quick: [...state.quick], buffs: state.buffs.map((one) => ({ id: one.id, t: one.t })),
        passiveIn: state.passiveIn, catches: state.catches,
        restock: Object.fromEntries(restock), marks: [...marks], rareClock: [...rareClock], line: state.line && !state.reel ? { ...state.line } : null,
        sunk: state.sunk, raiders: state.raiders, tyrant: state.tyrant, tyrantChests: state.tyrantChests.map((c) => ({ ...c })), wager: state.wager ? { ...state.wager } : null, favour: state.favour, xp: state.xp, curve: XP_CURVE, boatId: state.boatId, boats: Object.keys(state.boats),
        decos: Object.keys(state.decos), wearing: Object.keys(state.wearing).filter((id) => state.wearing[id]), caught: { ...state.caught },
        curios: Object.keys(state.curios), raised: state.raised, flags: state.flags.map((flag) => ({ ...flag, colors: [...flag.colors] })),
        look: { ...state.look }, taskVersion: 1, receipts: state.receipts.map(r => ({title:r.title, reward:{...r.reward}})), quests: state.quests.map((q) => ({ ...q, reward: { ...q.reward } })),
      };
      if (state.sinking || state.wrecked > 0) {
        if (state.level >= 4) { data.credits -= Math.min(200, Math.floor(data.credits * 0.1)); data.boat.hull = Math.ceil(data.boat.maxHull * 0.5); }
        else data.boat.hull = data.boat.maxHull;
        data.allies = [];
        data.passenger = null;
        data.adrift = true;
      }
      for (const piece of state.flotsam) {
        if (!piece.keeps || piece.gone) continue;
        for (const one of piece.loot) {
          if (one.kind === "trophy") data.trophies[one.id] = (data.trophies[one.id] || 0) + one.n;
          if (one.kind === "flag" && !data.flags.some((flag) => flag.id === one.id)) data.flags.push({ ...one.flag, colors: [...one.flag.colors] });
        }
      }
      return data;
    }

    syncRod(false);
    enterSea(false);
    // An empty quick wheel is filled with whatever is aboard, in the order of the list.
    if (state.quick.every((one) => !one)) for (const row of ITEM_LIST) if (itemCount(row.id) > 0) slotFor(row.id);
    // The worm near the boat and the eye under it (see `maintainWorm`, `maintainGaze`): neither is saved.
    state.worm = null;
    state.gaze = null;
    // The fleet (saved) and the errand in hand (not saved); and when an animal is next found in a net.
    state.allies = [];
    state.errand = null;
    state.snareAt = state.time + SNARE_FIRST;
    // The breath bar starts full, whatever size it is.
    state.sprint.energy = state.sprint.max = sprintMost();
    // (A keeper that had been called back, and paid for, is waiting again.)
    if (Number.isInteger(save?.echo) && save.echo >= 0 && save.echo < state.lamps) callEcho(save.echo, state.echoes);
    if (save?.adrift) washUp(true);
    // A voyage saved far out in water much too strong for this hand picks up at home instead of beside it.
    else if (save && !state.line && save.echo == null && !dockSpot() && !atlas.around(state.boat.x, state.boat.y, 1800).lairs.length && beyondMe(state.boat.x, state.boat.y)) {
      state.boat.x = state.port.x; state.boat.y = state.port.y; state.boat.vx = state.boat.vy = 0;
      openWater.x = state.boat.x; openWater.y = state.boat.y; currentChunk = ""; refreshNeighborhood();
      signal("notice", "Those waters were far above you: you are back at the home mooring", { x: state.boat.x, y: state.boat.y });
    }
    const seaAt = (x, y) => atlas.seaAt(x, y);
    // The graveyards whose middle is within `radius` of a point: { id, x, y, radius, level, name, wormId, slain, wrecks }.
    const graveyards = (x, y, radius = 3000) => gravesNear(x, y, radius).map((field) => ({ id: field.id, x: field.x, y: field.y, radius: field.radius, level: field.level, name: field.name, wormId: field.wormId,
      slain: Boolean(state.slain[field.wormId]), wrecks: field.wrecks }));
    // The crew of a sea, by the sea's id ("3,-2") or the crew's own ("sea:3,-2/crew"); null where there is none.
    const crewOf = (id) => { const at = /(-?\d+),(-?\d+)/.exec(String(id)); return at ? atlas.crewOf(Number(at[1]), Number(at[2])) : null; };
    function travel(p){
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||state.line||state.haul||state.sinking)return false;
      Object.assign(state.boat,{x:p.x,y:p.y,vx:0,vy:0});
      stopSprint();currentChunk="";refreshNeighborhood();
      state.biome=biomeAt(p.x,p.y);enterSea(false);
      state.nearPort=atPort();state.dockAt=dockSpot();
      return true;
    }
    while (state.quests.length < 3) state.quests.push(newQuest());
    const world = { realms: realmsOf(seed), travel, tackle, state, update, biomeAt, seaAt, crewOf, atlasNear, lampList, inHazard, ecology, startEvent, livelyAt, piracyAt, atPort, getRepairCost, rodPool, cast, fish, reel, reelPlan, fire, net, netWorthy, harpoon, strike, dash, sprint, summonLord, setPerches, setSolids, solidAt, graveyards, itemCount, itemMost: (id) => (itemById[id] ? stackMost(itemById[id]) : 0), adjustLine, interact, serialize };
    latestWorld = world;
    return world;
  }

  // The entry a roll `r` (0 to 1) takes out of a boss's pool.
  // `top` is how many times as likely the best (mythic) entry is: 2 for a boss that was shut behind a gauntlet. What
  // it gains comes off the common entries.
  function spoilAt(boss, r, top = 1) {
    const pool = spoils[boss] || spoils.knotmother;
    let left = clamp(r, 0, 0.999999);
    if (top > 1) {
      const best = pool.filter((entry) => entry.rarity === "mythic").reduce((sum, entry) => sum + entry.weight, 0);
      const plain = pool.filter((entry) => entry.rarity === "common").reduce((sum, entry) => sum + entry.weight, 0);
      const more = Math.min(best * (top - 1), plain * 0.9);
      for (const entry of pool) {
        left -= entry.rarity === "mythic" ? entry.weight * (1 + more / best) : entry.rarity === "common" ? entry.weight * (1 - more / plain) : entry.weight;
        if (left < 0) return entry;
      }
      return pool[0];
    }
    for (const entry of pool) { left -= entry.weight; if (left < 0) return entry; }
    return pool[0];
  }
  globalThis.HushWorld = { lampFigure, tasks, taskName, XP_CURVE, carryXp, lampCount: LAMPS, story: STORY, chapters: CHAPTERS, arms: ARMS, armClasses: ARM_CLASS, weaknessOf, harpoons: HARPOONS, ladder: LADDER, nextRung, gunModes: GUN_MODES, gunModeOrder: GUN_MODE_ORDER, eggTiers: EGG_TIERS, eggHold: EGG_HOLD, rodStyle, rodBook, slotWork, sets, hasSet, parts, partSlots, fitsGun, gunBuild, create, roles: ROLES, mergedMaterials, spoils, spoilAt, relics: relicById, gunMods: gunModById, gunBonus, rarityShare: RARITY_SHARE, duplicate: DUPLICATE,
    radiantRules: { RADIANT_EVERY, RADIANT_FIRST, RADIANT_RING, RADIANT_SECONDS, RADIANT_NEAR, RADIANT_UP, RADIANT_WARY, RADIANT_PACE, RADIANT_BEATS, RADIANT_PAY, RADIANT_XP, RADIANT_GLIMMER, RADIANT_SKILL }, radiantPet,
    bosses: bossTable, bossHealth, bossLevelAt, kitAt, moves: MOVES, SEA,
    // Stage 2: the level rule, ranks, chiefs, pirates, wanderers, gauntlets and named variants (`marks`: name and text of each).
    // Things to use (`items`: the list, baits included; `itemById`), the quick wheel's size and the most pals.
    items: ITEM_LIST, itemById, QUICK_SLOTS, PAL_SLOTS, USE_COOL, reelRules: { points: { perfect: 0.18, good: 0.09, miss: -0.1, stray: -0.02, against: 0.03, idle: 0 }, least: 0.05, most: 0.97, perfect: 0.2, beat: [2.4, 1.6], count: 1, pause: 0.6, start: 0.62, step: 0.045, base: [0.15, 0.7] }, ALLY_MAX, allyKinds: ALLY_KINDS, allySkills: ALLY_SKILLS,
    // What a crew's flag can be made of (`sea.crew`, `entity.crewLook`, `world.crewOf(id)`).
    crewEmblems: CREW_EMBLEMS, crewPatterns: CREW_PATTERNS, crewColors: CREW_MAIN,
    rankOf, ranks: RANKS, threatOf, levelEdge, marks: MARKS, chiefStyles: CHIEF_STYLES, chiefHealth, chiefStyleOf, pirates: PIRATES, pirateHealth, pirateHarm, npcs: NPCS, blessings: BLESSINGS,
    haulIron, haulIrons, haulDrag, haulPhases: HAUL_PHASES,
    rules: { HAUL_COOL, HAUL_ROPE, HAUL_OPEN, HAUL_YANK, HAUL_CRIT, HAUL_AGAINST, HAUL_SLOW, HAUL_SAIL, HAUL_EASE, HAUL_SLACK, HAUL_DIVE, HAUL_SIZE, BASE_TOUGH, BASE_OVER, DASH_SECONDS, SPRINT_SPEED, SPRINT_DRAIN, SPRINT_GAIN, SPRINT_REST, SPRINT_SPENT, SPRINT_BACK, SPRINT_MAX, SPRINT_KEEL, SPRINT_TEN, SPRINT_YANK,
      WRECK_PIECES, WRECK_NEAR, WRECK_FAR, WRECK_DRIFT, WRECK_SECONDS, FLOTSAM_NEAR, FLOTSAM_EVERY, FLOTSAM_MOST, FLOTSAM_GONE, LABEL_MOST, ALLY_HIT, ALLY_HARM, ALLY_MARK, ALLY_WARY, ALLY_MERCY, ALLY_CALM, ALLY_MEND, ERRAND_SECONDS, RESCUE_SECONDS, SNARE_EVERY, SNARE_FIRST, GRAVE_R, GRAVE_FIRST, GRAVE_FAR, GRAVE_CELL, GRAVE_RATE, WORM_LEN, HUMP_EVERY, HUMP_RISE, HUMP_SINK, HUMP_MOST, HUMP_WAKE, HUMP_R, HUMP_SOLID, HUMP_HARD, HEAD_RISE, HUMP_HURRY, WORM_OVER,
      GAZE_OPEN, GAZE_SHUT, GAZE_FOLLOW, GAZE_SIZE, BOAT_R, SHIP_BEAM, SHIP_LEAST, TRADER_R, BIG_SIZE, BIG_SHOWN, BIG_BEAM, BIG_HALF, BUMP_SPEED, BUMP_EVERY, BUMP_FAST, BUMP_HARM, BUMP_MOST, SOFT_PUSH,RAGE_WARN, RAGE_HARM, BOSS_HARM, CHIEF_HARM, BOSS_TOUGH, WARN_K, WARN_LEAST, RAGE_AT, CHIEF_SECS, CHIEF_SIZE, CHIEF_OVER, CHIEF_RATE, CHIEF_WAKE, CHIEF_LEASH, CHIEF_DOWN, PIRATE_SEAS, FORT_RATE, TRIAL_RATE, TRIAL_STEP, TRIAL_TOP, TRIAL_WIDTH,
      NPC_RATE, NPC_REACH, WAGER_NEED, WAGER_SECONDS, BLESSING_SECONDS, MARK_EVERY, MARK_HARM, XP_PER_LEVEL, XP_UNDER_SHARE, VARIETY_FLOOR, VARIETY_STEP, FIRST_CLEAR, THREAT_UNDER, THREAT_AMBER, THREAT_RED, EDGE_HARM, EDGE_GUN },
    // The sea a point of a given seed's world lies in (see `atlasOf`); `world.seaAt` is the same on a world of your own.
    seaOf: (seed, x, y) => atlasOf(makeSeed(seed)).seaAt(x, y), atlasOf: (seed) => atlasOf(makeSeed(seed)),
    atlasRules: { SEA, LAIR_EDGE, LAIR_APART, LAIR_HOME, LAIR_CLEAR, PORT_FROM_LAIR, RING_AT, LAIR_RATE, LIFE_REACH, SCENERY_REACH, CHUNK, BOSS_LEASH },
    // What lives at a point: the water there, its danger level, the pyramid of roles, the species with their share of
    // spawn groups, and how many are mutants. It reads the water from the world made last (`world.ecology` is the
    // same thing on a world of your own); `ecologyOf(biome, x, y)` needs no world at all.
    isGround, ecology: (x, y) => (latestWorld ? latestWorld.ecology(x, y) : ecologyOf("shelf", x, y)), ecologyOf, looks, FLEET_MAX, companionSkill, skills: skillTable, orders: ORDERS, petStyles: PET_STYLES, petNatures: PET_NATURES, petTraits: PET_TRAITS, petOf, petSkill, tameChance, dangerAt, forge, forgeState, forgeSlots: FORGE_SLOTS, trophyNames, canBefriend: () => false /* pals are frogs only */, HARPOON_LEVEL, heavy, biomes, materials, baits, gear, species, weapon, boats, levelFor, xpForLevel, MAX_LEVEL, NET_LEVEL, curios, digKinds };
}());
