(function () {
  "use strict";

  const habitats = {
    shelf: { name: "Sunwash Shelf", rod: 1, premium: 0 },
    kelp: { name: "Kelpwater", rod: 1, premium: 2 },
    shoal: { name: "Chalk Shoals", rod: 1, premium: 4 },
    current: { name: "Ravel Current", rod: 2, premium: 7 },
    trench: { name: "Blackglass Trench", rod: 2, premium: 10 },
  };

  const grades = {
    Common: { chance: 0.42, amount: 2, value: 10, salvage: 5 },
    Uncommon: { chance: 0.30, amount: 3, value: 17, salvage: 8 },
    Rare: { chance: 0.16, amount: 2, value: 30, salvage: 14, tug: 2.8, rare: true },
    Colossal: { chance: 0.13, amount: 5, value: 52, salvage: 22, tug: 4.8, rare: true },
  };

  const groups = {
    shelf: {
      sunbutton: {
        name: "Sunbutton", motion: "fish", size: 38, depth: 0.31, bait: "worm", material: "scale",
        description: "A Sunbutton turns its broad gold flank into the light, then disappears edge-on between the ripples.",
      },
      pearltoad: {
        name: "Pearltoad", motion: "newt", size: 55, depth: 0.48, bait: "glow", material: "fiber",
        description: "It pumps silvery air into two soft shoulder sacs to hold its place above the sand.",
        passive: 29,
      },
      leafskate: {
        name: "Leafskate", motion: "ray", size: 66, depth: 0.44, bait: "worm", material: "fiber",
        description: "Pale veins spread across its pointed fins. In still water it folds them like a resting leaf.",
        towSpeed: 0.11,
      },
      bellmidge: {
        name: "Bellmidge", motion: "jelly", size: 50, depth: 0.57, bait: "glow", material: "pearl", rarity: "Uncommon", amount: 1,
        description: "Gold specks around its bell brighten in sequence as the trailing whiskers curl.",
      },
      clovershell: {
        name: "Clovershell", motion: "shell", size: 64, depth: 0.61, bait: "shrimp", material: "plate", rarity: "Uncommon",
        description: "One shell has grown into four overlapping clover lobes. The oldest lobe darkens first each winter.",
      },
      honeygill: {
        name: "Honeygill", motion: "newt", size: 47, depth: 0.37, bait: "shrimp", material: "scale",
        description: "It fans orange gill freckles with broad webbed arms while waiting beside little eddies.",
      },
      silversprig: {
        name: "Silversprig", motion: "fish", size: 45, depth: 0.46, bait: "worm", material: "scale",
        description: "Its long dorsal sprig bends just before the silver fish turns. Watch the sprig to follow it.",
      },
      ribbonbud: {
        name: "Ribbonbud", motion: "coil", size: 79, depth: 0.59, bait: "shrimp", material: "pearl", rarity: "Rare", requiredRod: 2,
        description: "Coral-colored feather buds open along a soft slate back on the first strong tide of the day.",
        towSpeed: 0.19,
      },
      splitfin: {
        name: "Splitfin", motion: "fish", size: 43, depth: 0.43, bait: "worm", material: "scale",
        description: "The two halves of its tail work apart. Each flick sends the coral body in a different direction.",
      },
      porchray: {
        name: "Porchray", motion: "ray", size: 69, depth: 0.53, bait: "glow", material: "fiber", rarity: "Uncommon",
        description: "Small fish shelter under the broad scalloped fins when a shadow passes overhead.",
        passive: 23,
      },
    },
    kelp: {
      fernfrill: {
        name: "Fernfrill", motion: "newt", size: 60, depth: 0.56, bait: "glow", material: "fiber",
        description: "The fronds along its neck fold inward when it slips between two crowded kelp stalks.",
      },
      burrtail: {
        name: "Burrtail", motion: "newt", size: 61, depth: 0.62, bait: "shrimp", material: "fiber",
        description: "It ferries little seed burrs through the kelp until they snag on stone and take root.",
      },
      rootshoe: {
        name: "Rootshoe", motion: "shell", size: 78, depth: 0.70, bait: "shrimp", material: "plate", rarity: "Uncommon", requiredRod: 2,
        description: "Its curved shield hides a row of murmuring leglets that rake silt from buried roots.",
      },
      mossmunch: {
        name: "Mossmunch", motion: "shell", size: 113, depth: 0.68, bait: "shrimp", material: "plate", rarity: "Uncommon", requiredRod: 2,
        description: "Rounded sponges grow on its square shell. It grazes a clearing wide enough for a boat to turn.",
        towSpeed: 0.24,
      },
      pollenmote: {
        name: "Pollenmote", motion: "newt", size: 54, depth: 0.49, bait: "glow", material: "fiber",
        description: "A fleck of yellow along its back breaks into tiny seed pods as it crosses a patch of light.",
        passive: 26,
      },
      lacefin: {
        name: "Lacefin", motion: "ray", size: 93, depth: 0.65, bait: "glow", material: "fiber", rarity: "Uncommon",
        description: "Water shines through the fine windows in its fins, leaving scalloped shadows on the kelp below.",
        towSpeed: 0.14, passive: 31,
      },
      barkbelly: {
        name: "Barkbelly", motion: "newt", size: 100, depth: 0.69, bait: "shrimp", material: "plate", rarity: "Uncommon", requiredRod: 2,
        description: "Long channels in the ochre armor collect kelp fragments until the swimmer resembles a fallen branch.",
      },
      dewcoil: {
        name: "Dewcoil", motion: "coil", size: 129, depth: 0.74, bait: "glow", material: "pearl", rarity: "Rare", requiredRod: 2,
        description: "The pale spots along its coil seem to hang in place after the emerald body has passed.",
        towSpeed: 0.22,
      },
      pondcrown: {
        name: "Pondcrown", motion: "newt", size: 65, depth: 0.54, bait: "worm", material: "fiber",
        description: "Its marigold neck ridges comb the surface of the kelp as it pushes through with both oval fins.",
      },
      mosslantern: {
        name: "Mosslantern", motion: "shell", size: 99, depth: 0.76, bait: "glow", material: "pearl", rarity: "Rare", requiredRod: 2,
        description: "A short amber lamp swings under the rim of its moss dish. Young fry follow the light in single file.",
        passive: 19,
      },
    },
    shoal: {
      chalkstrider: {
        name: "Chalkstrider", motion: "shell", size: 80, depth: 0.54, bait: "shrimp", material: "plate", rarity: "Uncommon", requiredRod: 2,
        description: "It tests every limestone shelf with one clay-colored claw before crossing on folded legs.",
      },
      opalray: {
        name: "Opalray", motion: "ray", size: 73, depth: 0.42, bait: "worm", material: "fiber",
        description: "Its fan appears cream above pale sand and mauve above slate. The coral tail keeps the same bands.",
        towSpeed: 0.14,
      },
      pebbleback: {
        name: "Pebbleback", motion: "shell", size: 106, depth: 0.58, bait: "shrimp", material: "plate", rarity: "Uncommon", requiredRod: 2,
        description: "Rounded blue-gray plates fit together like beach pebbles. Jade paddles scull beneath the outer rim.",
        towSpeed: 0.21,
      },
      tidelily: {
        name: "Tidelily", motion: "newt", size: 58, depth: 0.32, bait: "glow", material: "fiber",
        description: "Its peach gill petals lie flat against its neck until a warm tide coaxes them open.",
      },
      sandspool: {
        name: "Sandspool", motion: "coil", size: 119, depth: 0.61, bait: "shrimp", material: "pearl", rarity: "Rare", requiredRod: 2,
        description: "A Sandspool curls tightly around a pocket of loose sand, then unthreads itself as the water rises.",
        towSpeed: 0.19,
      },
      crownclam: {
        name: "Crownclam", motion: "shell", size: 94, depth: 0.65, bait: "glow", material: "pearl", rarity: "Uncommon", requiredRod: 2, amount: 1,
        description: "A ridged shell rides on its indigo mantle. The smallest paddles are tucked beneath the tallest ridges.",
      },
      seaglasshopper: {
        name: "Seaglass Hopper", motion: "newt", size: 55, depth: 0.38, bait: "worm", material: "scale",
        description: "Its long webbed feet skim the sand. Transparent ear sails catch the first sign of a ripple.",
        passive: 28,
      },
      brineorchid: {
        name: "Brine Orchid", motion: "newt", size: 67, depth: 0.53, bait: "glow", material: "fiber", rarity: "Uncommon",
        description: "Small shrimp settle under its soft orchid frill. Two ivory feelers test the water ahead.",
      },
      drifturchin: {
        name: "Drifturchin", motion: "shell", size: 57, depth: 0.48, bait: "shrimp", material: "plate",
        description: "Tiny paddles steer the tawny disc sideways across the sand while its spines lie flat in the flow.",
      },
      flintjaw: {
        name: "Flintjaw", motion: "fish", size: 141, depth: 0.67, bait: "shrimp", material: "plate", rarity: "Rare", requiredRod: 2, amount: 4,
        description: "The broad flint head rests against ledges. Only the peach markings along its jaw betray the waiting fish.",
        towSpeed: 0.26,
      },
    },
    current: {
      silkwhip: {
        name: "Silkwhip", motion: "coil", size: 102, depth: 0.62, bait: "shrimp", material: "fiber", rarity: "Uncommon",
        description: "Long dark filaments trail a striped back in parallel lines, even through a crossing current.",
      },
      copperkite: {
        name: "Copperkite", motion: "ray", size: 127, depth: 0.66, bait: "shrimp", material: "scale", rarity: "Uncommon",
        description: "Its wings tip down to turn. Ivory spots vanish one by one as the copper ray banks through a seam.",
        towSpeed: 0.24,
      },
      seamrunner: {
        name: "Seamrunner", motion: "fish", size: 64, depth: 0.56, bait: "shrimp", material: "scale", requiredRod: 1,
        description: "It follows the thin meeting line of two currents, keeping the diamond seam of its back dead straight.",
      },
      plumethread: {
        name: "Plumethread", motion: "coil", size: 159, depth: 0.75, bait: "glow", material: "pearl", rarity: "Rare",
        description: "Golden plumes unwind behind its shoulders. The last one is still turning after the head has changed course.",
        towSpeed: 0.28,
      },
      cobaltdarter: {
        name: "Cobalt Darter", motion: "fish", size: 83, depth: 0.61, bait: "worm", material: "scale",
        description: "A red triangular tail steers the cobalt swimmer through eddies that would spin a heavier fish around.",
      },
      knotfin: {
        name: "Knotfin", motion: "shell", size: 101, depth: 0.71, bait: "shrimp", material: "plate", rarity: "Uncommon",
        description: "New lines grow around the old knots in its back as the slate shell hardens through successive storms.",
      },
      foamcrest: {
        name: "Foamcrest", motion: "fish", size: 137, depth: 0.54, bait: "glow", material: "fiber", rarity: "Uncommon",
        description: "Silver frill tips tremble in fast water like foam at the edge of a breaking wave.",
        towSpeed: 0.23, passive: 24,
      },
      windnewt: {
        name: "Windnewt", motion: "newt", size: 82, depth: 0.64, bait: "glow", material: "fiber",
        description: "One long arm folds while the other opens. It changes direction without losing speed in the current.",
      },
      fernneedle: {
        name: "Fernneedle", motion: "fish", size: 74, depth: 0.60, bait: "worm", material: "scale",
        description: "Three green blades along a long snout vibrate as it tests the speed of the water around it.",
      },
      stormtassel: {
        name: "Stormtassel", motion: "ray", size: 174, depth: 0.78, bait: "glow", material: "pearl", rarity: "Rare", requiredRod: 3, tug: 3.35,
        description: "At the strongest bend of the current, two gold tassels show where its wide slate fins begin.",
        towSpeed: 0.32,
      },
    },
    trench: {
      inkveil: {
        name: "Inkveil", motion: "jelly", size: 115, depth: 0.82, bait: "glow", material: "fiber", rarity: "Uncommon",
        description: "A chalk crescent marks its bell. The shadowy ribbons below it fold inward like a closing curtain.",
      },
      emberwisp: {
        name: "Emberwisp", motion: "newt", size: 101, depth: 0.73, bait: "glow", material: "fiber",
        description: "Five steady orange lights mark its winding body. It dims each light in turn when it approaches a ledge.",
        passive: 28,
      },
      moonmason: {
        name: "Moonmason", motion: "leviathan", size: 331, depth: 0.88, bait: "glow", material: "plate", rarity: "Colossal", requiredRod: 3,
        description: "Pale crescent scars join the edges of its weathered plates, each seam wide enough to shelter a fry.",
        towSpeed: 0.35,
      },
      chimespine: {
        name: "Chimespine", motion: "coil", size: 152, depth: 0.82, bait: "glow", material: "pearl", rarity: "Rare", requiredRod: 3,
        description: "Six pale shell fins fold against its back in sequence. In calm water their edges click softly together.",
      },
      gloamtoad: {
        name: "Gloamtoad", motion: "newt", size: 113, depth: 0.77, bait: "shrimp", material: "plate", rarity: "Uncommon",
        description: "The small amber eyes remain fixed as its dark crescent shield disappears into a silt cloud.",
      },
      brinearch: {
        name: "Brinearch", motion: "ray", size: 176, depth: 0.84, bait: "glow", material: "plate", rarity: "Uncommon", requiredRod: 3,
        description: "Its long curved fins cast a shadow like a bridge across drifting clouds of pale plankton.",
        towSpeed: 0.27,
      },
      glassghost: {
        name: "Glassghost", motion: "coil", size: 167, depth: 0.85, bait: "glow", material: "pearl", rarity: "Rare", requiredRod: 3,
        description: "Thin feather fins catch the light from minute organisms living along its ivory spine.",
        towSpeed: 0.28,
      },
      duskbulb: {
        name: "Duskbulb", motion: "fish", size: 75, depth: 0.72, bait: "glow", material: "scale",
        description: "Its lantern floats just ahead of the dark snout. The smaller glassy spots flash when it draws near.",
      },
      tombshell: {
        name: "Tombshell", motion: "shell", size: 182, depth: 0.86, bait: "shrimp", material: "plate", rarity: "Uncommon", requiredRod: 3, tug: 3.15,
        description: "Garnet coral grows in the cracks of this old shell. Broad salt-white paddles keep it just above the bed.",
        towSpeed: 0.31,
      },
      velvetmaw: {
        name: "Velvetmaw", motion: "leviathan", size: 291, depth: 0.91, bait: "shrimp", material: "plate", rarity: "Colossal", requiredRod: 3, tug: 4.35,
        description: "Soft fan fins ripple along its indigo body. The wide head parts a cloud of silt without lifting it.",
        towSpeed: 0.34, passive: 22,
      },
    },
  };

  const entries = [];
  for (const [biome, group] of Object.entries(groups)) {
    const habitat = habitats[biome];
    for (const [id, data] of Object.entries(group)) {
      const rarity = data.rarity || "Common";
      const grade = grades[rarity];
      const companion = data.towSpeed && data.passive ? "Tows the boat and gathers small fish along the way."
        : data.towSpeed ? "Gives the boat a steady towing boost."
        : data.passive ? "Collects Reef Fry as you sail or drift." : null;
      entries.push([id, {
        ...grade,
        rarity,
        requiredRod: habitat.rod,
        value: grade.value + habitat.premium,
        salvage: grade.salvage + Math.floor(habitat.premium / 2),
        habitat: habitat.name,
        biome,
        water: [biome],
        ...data,
        companion,
      }]);
    }
  }

  globalThis.HushCreatureCatalog = Object.fromEntries(entries);
}());
