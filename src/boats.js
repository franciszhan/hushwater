// PROTOTYPE - NOT FOR PRODUCTION
// Thirty hulls spread over levels 1 to 50, and the decorations that shiny catches pay for.
// The rules read the numbers; the renderer reads `look`.
(() => {
  'use strict';
  // speed: multiplier · hull: extra hull points · luck: added to every hooking chance · guns: balls per shot
  // power: added to each ball's damage · quiet: wary creatures let it this much closer (0..1)
  const B = (id, name, blurb, stats, cost, look) => ({ id, name, blurb, speed: 1, hull: 0, luck: 0, guns: 1, power: 0, quiet: 0, ...stats, cost, look });
  // Costs use the six kept materials only (scale, fiber, plate, pearl, salvage, glimmer). Chitin became plate, hide became
  // fiber, and ink and frost glass became pearls at two for one. The first nine hulls after the skiff cost a little more than they did.
  // The level each hull opens at, cheapest first: one a level to begin with, then further apart up to the cap of 50.
  const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 37, 40, 43, 46, 50];
  const list = [
    B('skiff', 'Reed Skiff', 'The boat you were given. It floats.', {}, {}, {}),
    B('tarred', 'Tarred Skiff', 'The same boat, with the leaks stopped.', { hull: 20 }, { credits: 30, scale: 6 }, { hull: '#6a4a30', trim: '#d9b24a' }),
    B('lugger', 'Shelf Lugger', 'A little longer, with a patched lugsail.', { speed: 1.12, hull: 30 }, { credits: 60, scale: 10, fiber: 4 }, { long: 1.15, sails: 1, cloth: '#e8dcb8' }),
    B('sampan', 'Painted Sampan', 'Eyes on the bow so it can find fish.', { speed: 1.12, hull: 35, luck: .05 }, { credits: 90, scale: 12, plate: 4 }, { long: 1.15, hull: '#2f7f78', trim: '#e8432a', deck: '#e6c88a', eyes: true }),
    B('dory', 'Crab Dory', 'Wide, flat and very hard to tip.', { hull: 70, luck: .04 }, { credits: 120, plate: 14 }, { long: 1.1, beam: 1.4, hull: '#c05a3a', trim: '#f0e0c0' }),
    B('junk', 'Lantern Junk', 'Two ribbed sails and a lamp on every corner.', { speed: 1.2, hull: 60, luck: .06 }, { credits: 160, fiber: 12, plate: 7 }, { long: 1.35, beam: 1.15, sails: 2, cloth: '#c8402a', hull: '#5a3a2a', lamps: 4 }),
    B('koi', 'Koi Rider', 'Not a boat. A very large, very patient koi.', { speed: 1.25, hull: 40, luck: .09, quiet: .5 }, { credits: 200, scale: 24, pearl: 2 }, { mount: 'koimount', mountSize: 150 }),
    B('gunboat', 'Brass Gunboat', 'Two guns and room for powder.', { speed: 1.1, hull: 100, guns: 2, power: 1 }, { credits: 250, salvage: 9, plate: 10 }, { long: 1.35, beam: 1.2, hull: '#3a4a4a', trim: '#d9a83a', cannons: 2 }),
    B('cutter', 'Kelp Cutter', 'Narrow and quick. It cuts weed like a knife.', { speed: 1.36, hull: 70, luck: .05 }, { credits: 290, fiber: 22 }, { long: 1.5, beam: .85, sails: 2, cloth: '#b8d8a0', hull: '#2f5a3a', trim: '#e8e0b0' }),
    B('kettle', 'The Kettle', 'A paddle steamer that whistles when it is pleased.', { speed: 1.3, hull: 130, guns: 2 }, { credits: 340, salvage: 13, plate: 12 }, { long: 1.5, beam: 1.25, hull: '#7a3a2a', trim: '#f0d8a0', funnels: 1, paddles: true }),
    B('turtlebarge', 'Turtle Barge', 'A deck lashed to a turtle that was going that way anyway.', { speed: .95, hull: 230, luck: .08, quiet: .4 }, { credits: 330, plate: 22, fiber: 8 }, { mount: 'greendrifter', mountSize: 190 }),
    B('whaler', 'Deepwater Whaler', 'Heavy lines, heavy winch, heavy catch.', { speed: 1.2, hull: 150, luck: .13 }, { credits: 390, fiber: 24 }, { long: 1.6, beam: 1.3, sails: 2, cloth: '#e0d8c0', hull: '#2a2a34', trim: '#c8c0a0', winch: true }),
    B('twinstack', 'Twin-Stack Steamer', 'Two funnels, twice the smoke, most of the speed.', { speed: 1.45, hull: 170, guns: 2, power: 1 }, { credits: 450, salvage: 18, plate: 12 }, { long: 1.7, beam: 1.25, hull: '#2f3a5a', trim: '#e8b84a', funnels: 2, cannons: 2 }),
    B('swan', 'Swan Boat', 'For pleasure. It is surprisingly good at fishing.', { speed: 1.2, hull: 120, luck: .12, quiet: .6 }, { credits: 500, pearl: 6, fiber: 12 }, { long: 1.3, beam: 1.3, hull: '#f6f2e8', deck: '#f0d8a0', trim: '#f0a03a', swan: true }),
    B('ironclad', 'Ironclad', 'Plated all over. Slow to start and slow to stop.', { speed: 1.05, hull: 320, guns: 3, power: 1 }, { credits: 580, salvage: 26, plate: 20 }, { long: 1.7, beam: 1.45, hull: '#3a3e44', deck: '#5a5e64', trim: '#8a8e94', funnels: 1, cannons: 4 }),
    B('clipper', 'Storm Clipper', 'Three masts and nothing to slow it down.', { speed: 1.65, hull: 160, guns: 2 }, { credits: 660, fiber: 34 }, { long: 1.95, beam: 1.1, sails: 3, cloth: '#f4f0e0', hull: '#1e2a44', trim: '#d83a2a' }),
    B('lily', 'Lily Raft', 'A leaf the size of a room. Nothing in the water minds it.', { speed: 1.15, hull: 140, luck: .14, quiet: .9 }, { credits: 720, fiber: 26, pearl: 4 }, { mount: 'lilyraft', mountSize: 150, still: true }),
    B('dredger', 'Trawl Dredger', 'It fishes with a crane.', { speed: 1.15, hull: 250, luck: .2 }, { credits: 800, salvage: 24, fiber: 14 }, { long: 1.75, beam: 1.5, hull: '#8a6a2a', deck: '#b89a5a', trim: '#2a2a2a', funnels: 1, winch: true }),
    B('manta', 'Manta Glider', 'Stand on its back and hold on.', { speed: 1.8, hull: 150, luck: .1, quiet: .5 }, { credits: 880, fiber: 30, pearl: 6 }, { mount: 'skycloak', mountSize: 230 }),
    B('prize', 'Corsair\'s Prize', 'Taken from the raiders, black sails and all.', { speed: 1.5, hull: 280, guns: 4, power: 2 }, { credits: 980, salvage: 40, pearl: 4 }, { long: 1.9, beam: 1.3, sails: 3, cloth: '#1a1c20', hull: '#25201f', trim: '#8f2a22', cannons: 4 }),
    B('tender', 'Lighthouse Tender', 'It carries its own lighthouse. Fish come to look.', { speed: 1.3, hull: 240, luck: .18 }, { credits: 1080, plate: 24, pearl: 7 }, { long: 1.6, beam: 1.35, hull: '#e8e0d0', trim: '#d83a2a', deck: '#c8b890', tower: true }),
    B('frostbreaker', 'Frostbreaker', 'A steel bow for pushing through the floes.', { speed: 1.3, hull: 380, guns: 3, power: 2 }, { credits: 1180, pearl: 6, salvage: 30 }, { long: 1.85, beam: 1.4, hull: '#c83a2a', deck: '#e8e8e0', trim: '#f4f4f0', funnels: 1, cannons: 2 }),
    B('longship', 'Bone Longship', 'Ribs for a hull and a skull for a prow.', { speed: 1.6, hull: 300, guns: 3, power: 2, luck: .08 }, { credits: 1300, plate: 30, fiber: 20 }, { long: 2.0, beam: 1.15, hull: '#e6e2c8', deck: '#b8ae8a', trim: '#f4f0dc', sails: 1, cloth: '#8a2a2a', bones: true }),
    B('teahouse', 'Floating Tea House', 'A tiled roof, paper lamps, and a kettle always on.', { speed: 1.25, hull: 300, luck: .22, quiet: .6 }, { credits: 1420, fiber: 30, pearl: 10 }, { long: 1.7, beam: 1.5, hull: '#6a2a2a', deck: '#e6c88a', trim: '#2f5a4a', roof: true, lamps: 6 }),
    B('dreadnought', 'Dreadnought', 'Five guns. People move out of its way.', { speed: 1.15, hull: 520, guns: 5, power: 3 }, { credits: 1600, salvage: 60, plate: 34 }, { long: 2.2, beam: 1.6, hull: '#2a3038', deck: '#4a5058', trim: '#b8a04a', funnels: 2, cannons: 6 }),
    B('whalerider', 'Whale Rider', 'It agreed to carry you. It did not agree to hurry.', { speed: 1.5, hull: 420, luck: .16, quiet: .7 }, { credits: 1780, fiber: 34, pearl: 7 }, { mount: 'soundingwhale', mountSize: 330 }),
    B('kite', 'Kite Skiff', 'Pulled by three kites. It barely touches the water.', { speed: 2.0, hull: 220, luck: .1 }, { credits: 1950, fiber: 40, pearl: 10 }, { long: 1.3, beam: .9, hull: '#f0e8d0', trim: '#e8432a', kites: 3 }),
    B('diver', 'Abyss Bell', 'A brass diving bell on a barge. It fishes where the light stops.', { speed: 1.2, hull: 380, luck: .3 }, { credits: 2150, pearl: 25, salvage: 40 }, { long: 1.7, beam: 1.5, hull: '#3a2a20', deck: '#6a5a40', trim: '#d9a83a', bell: true, funnels: 1 }),
    B('dragon', 'Dragon Barque', 'Scaled, gilded, and loud.', { speed: 1.7, hull: 460, guns: 4, power: 3, luck: .1 }, { credits: 2400, scale: 60, pearl: 14, salvage: 40 }, { long: 2.1, beam: 1.3, hull: '#1e6a4a', deck: '#e6c88a', trim: '#f0c03a', sails: 2, cloth: '#e8432a', cannons: 4, dragon: true }),
    B('hushwater', 'The Hushwater', 'The boat the sea is named after. Or the other way round.', { speed: 1.9, hull: 600, guns: 5, power: 4, luck: .3, quiet: .8 }, { credits: 3000, pearl: 49, glimmer: 6 }, { long: 2.2, beam: 1.4, hull: '#12283a', deck: '#d8e8e8', trim: '#7affd8', sails: 3, cloth: '#e8fff8', cannons: 4, lamps: 6, glow: true }),
  ].map((boat, index) => ({ ...boat, level: LEVELS[index] }));

  // Hulls that cannot be built: each comes out of a chest left by one boss (`spoil: true`, `from` the boss). They reuse
  // the shapes above with their own colours; `look.figurehead` says what should stand at the stem. `level` is past the
  // cap so that no level ever "opens" one, and `cost` is empty: `buyBoat` refuses them.
  const S = (id, from, name, blurb, stats, look) => ({ ...B(id, name, blurb, stats, {}, look), level: 99, spoil: true, from });
  list.push(
    S('ninetyninth', 'hundredth', 'The Ninety-Ninth', 'A stone barge with a bowl of fire at the bow. It was one of the Watchers, once.', { speed: 1.2, hull: 520, guns: 3, power: 2 }, { long: 1.7, beam: 1.5, hull: '#7c837b', deck: '#a2a596', trim: '#6f9a3a', lamps: 2, cannons: 2, figurehead: 'idol' }),
    S('knotcutter', 'knotmother', 'The Knotted Cutter', 'Black sails, and rigging that ties itself.', { speed: 1.6, hull: 360, guns: 4, power: 3 }, { long: 1.9, beam: 1.2, sails: 3, cloth: '#3a1030', hull: '#1a1420', trim: '#f0a0b8', cannons: 4, figurehead: 'squid' }),
    S('baroncarapace', 'gravecrab', "The Baron's Carapace", 'The Reef Baron\'s own shell, turned over and caulked. The coral came with it.', { speed: 1.15, hull: 420, guns: 3, power: 2 }, { long: 1.3, beam: 1.55, hull: '#c8553a', deck: '#f0b890', trim: '#3fd0c0', cannons: 2, figurehead: 'crab' }),
    S('littlehearth', 'hearthback', 'The Little Hearth', 'The house from the Hearthback\'s shell, afloat. The chimney still smokes.', { speed: 1.3, hull: 480, luck: .24, quiet: .7 }, { long: 1.7, beam: 1.5, hull: '#5a7a4a', deck: '#c8d8a0', trim: '#7a3a2a', roof: true, lamps: 6, funnels: 1, figurehead: 'house' }),
    S('lilythrone', 'lilyking', 'The Lily Throne', 'The pad the King sat on. Nothing in the water has ever minded it.', { speed: 1.35, hull: 300, luck: .2, quiet: .95 }, { mount: 'lilyraft', mountSize: 190, still: true, trim: '#f078a0', figurehead: 'frog' }),
    S('sevenprow', 'hydra', 'Seven-Prow Galley', 'Seven carved heads at the stem. They face seven ways and none of them is back.', { speed: 1.75, hull: 440, guns: 4, power: 3 }, { long: 2.1, beam: 1.3, hull: '#2f5a3c', deck: '#a8d08a', trim: '#f2e24a', sails: 2, cloth: '#16281c', cannons: 4, dragon: true, figurehead: 'hydra' }),
    S('stiltwalker', 'palewalker', 'The Stilt-Walker', 'A white hull under three pale kites. It hardly wets its keel.', { speed: 2.05, hull: 300, luck: .12 }, { long: 1.3, beam: .9, hull: '#f4f0e6', deck: '#d8d4c8', trim: '#ff6a4a', kites: 3, figurehead: 'crane' }),
    S('chamberedboat', 'spiralking', 'The Chambered Boat', 'A boat built into one whorl of the King\'s shell. It rises and sinks a hand\'s breadth as it pleases.', { speed: 1.4, hull: 420, luck: .32 }, { long: 1.7, beam: 1.5, hull: '#f0e0c8', deck: '#e8d0b0', trim: '#8a3a22', bell: true, glow: true, figurehead: 'shell' }),
    S('frostglider', 'frostwing', 'Frostwing Glider', 'Stand between the wings and do not look down.', { speed: 2.1, hull: 420, luck: .15, quiet: .6, guns: 2 }, { mount: 'skycloak', mountSize: 260, hull: '#bfe8f4', trim: '#ffffff', glow: true, figurehead: 'wing' }),
    S('palebarque', 'keptone', 'The Pale Barque', 'White from stem to stern, with one red sail. The sea is quieter round it.', { speed: 1.95, hull: 560, guns: 4, power: 4, luck: .25, quiet: .7 }, { long: 2.2, beam: 1.4, hull: '#f6f4ee', deck: '#e8e4dc', trim: '#d8241a', sails: 3, cloth: '#d8241a', cannons: 4, lamps: 6, glow: true, figurehead: 'serpent' }),
    S('lastengine', 'custodian', 'The Last Engine', 'What the Custodian was keeping the city for. Six guns, and it has not forgotten how.', { speed: 1.35, hull: 700, guns: 6, power: 4 }, { long: 2.2, beam: 1.6, hull: '#6f7f8a', deck: '#4a5058', trim: '#ff5a3a', funnels: 2, cannons: 6, glow: true, figurehead: 'engine' }),
  );

  // Decorations are bought with glimmer, which only shiny catches give.
  const decos = {
    pennant: { name: 'Long Pennant', blurb: 'A red streamer from a pole at the stern.', cost: { glimmer: 1 } },
    bluelamp: { name: 'Sea-fire Lantern', blurb: 'The bow lantern burns cold blue.', cost: { glimmer: 1, pearl: 2 } },
    garland: { name: 'Shell Garland', blurb: 'White shells strung along the rail.', cost: { glimmer: 2, plate: 6 } },
    figurehead: { name: 'Gilded Figurehead', blurb: 'A golden fish leaping from the stem.', cost: { glimmer: 2, pearl: 2 } },
    goldhat: { name: 'Gilt Hat', blurb: 'The Lamplighter\'s hat, lacquered gold.', cost: { glimmer: 3 } },
    kitetail: { name: 'Tail of Kites', blurb: 'Five small kites flying in a line behind you.', cost: { glimmer: 4, fiber: 10 } },
    halo: { name: 'Glimmer Wake', blurb: 'Sparks of light rise where the boat has been.', cost: { glimmer: 6 } },
  };

  globalThis.HushBoats = { list, byId: Object.fromEntries(list.map(boat => [boat.id, boat])), decos };
})();
