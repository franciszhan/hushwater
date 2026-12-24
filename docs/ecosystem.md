# The ecosystem of Hushwater

This explains, in plain words, how `src/world.js` decides what lives where, how many, at what level, in what company,
and what else happens out there. The tables are generated from the game's own data, so they are what the game does.

Everything here can be asked of the running game: `world.ecology(x, y)` (or `HushWorld.ecology(x, y)`, which uses the
world made last) returns `{ biome, level, roles, species: [{ id, role, level, weight }], mutantRate, density, lively, pirates }`
for any point. `HushWorld.ecologyOf(biome, x, y)` is the same without a world (you say which water).

## 1. Every species

Each animal has, on its row in `HushWorld.species`:

- `role`: what it does for a living. **shoaler** (small fish in numbers), **grazer** (eats weed and growth: turtles,
  slugs, small plain fish, shelled things), **forager** (picks over the bottom and the weed: newts, rays, small eels and
  squid), **bottom** (crabs, shrimps, stars, urchins), **drifter** (jellies), **ambusher** (waits: crocodiles, eels,
  snapping turtles, anything with a lure), **hunter** (chases: sharks, fast rare fish, dolphins and seals, big squid),
  **apex** (the giants, and anything of ferocity 3 or more).
- `level`: the weakest it is ever met. It starts from the level at which the rod it needs arrives (rod 1 to 5 arrive at
  levels 1, 2, 6, 14, 24), moves up toward the next rod's level with its size and rarity, and is never below the lowest
  level of the waters it lives in. Further from home the same species is met at higher levels, up to 50.
- `water`: the waters it lives in. It is never dealt anywhere else.
- `band`: where in the water it keeps (surface, mid, deep, abyss, bottom). Abyss animals are not dealt into shallow
  waters, and deep ones are scarce there.
- `habit` and `groupSize`: the company it keeps (section 5).

| Species | id | Role | Level | Rod | Size | Waters | Depth | Company | Gives |
|---|---|---|---|---|---|---|---|---|---|
| Reef Fry | `reeffry` | shoaler | 1 | 1 | 16 | shelf, kelp, shoal | surface | school | 2 scale |
| Bluebell Tang | `bluebell` | shoaler | 1 | 1 | 22 | shelf | mid | school | 2 scale |
| Skipjack Glider | `glider` | shoaler | 2 | 1 | 36 | current, canyon | mid | school | 2 scale |
| Ember Clown | `emberclown` | shoaler | 3 | 1 | 20 | reef | mid | school | 2 scale |
| Sunflake | `sunflake` | shoaler | 3 | 1 | 26 | reef | mid | school | 2 scale |
| Spitfish | `spitfish` | shoaler | 3 | 1 | 30 | mangrove, marsh | mid | school 6-14 | 2 scale |
| Mudskipper | `mudskip` | shoaler | 3 | 1 | 28 | mangrove, marsh | mid | school 6-14 | 2 scale |
| Glassfin | `glassfin` | shoaler | 12 | 1 | 40 | ice | mid | school | 2 scale |
| Frost Krill | `frostkrill` | shoaler | 12 | 1 | 16 | ice | mid | school | 2 scale |
| Cinder Fry | `cinderfry` | shoaler | 16 | 1 | 18 | volcano | mid | school | 2 scale |
| Sunbutton | `sunbutton` | grazer | 1 | 1 | 38 | shelf | surface | family 3-5 | 2 scale |
| Clovershell | `clovershell` | grazer | 1 | 1 | 64 | shelf | bottom | family 3-5 | 3 plate |
| Silversprig | `silversprig` | grazer | 1 | 1 | 45 | shelf | mid | family 3-5 | 2 scale |
| Splitfin | `splitfin` | grazer | 1 | 1 | 43 | shelf | mid | family 3-5 | 2 scale |
| Drifturchin | `drifturchin` | grazer | 1 | 1 | 57 | shoal | bottom | family 3-5 | 2 plate |
| Tangle Bass | `tanglebass` | grazer | 1 | 1 | 58 | kelp | mid | family 3-5 | 2 scale |
| Kettlepuff | `kettlepuff` | grazer | 2 | 1 | 72 | shelf, shoal | deep | solitary | 4 scale |
| Mossback | `mossback` | grazer | 3 | 2 | 110 | kelp, shoal, current | deep | herd 5-9 | 3 plate |
| Rootshoe | `rootshoe` | grazer | 3 | 2 | 78 | kelp | bottom | family 3-5 | 3 plate |
| Mossmunch | `mossmunch` | grazer | 3 | 2 | 113 | kelp | bottom | herd 5-9 | 3 plate |
| Chalkstrider | `chalkstrider` | grazer | 3 | 2 | 80 | shoal | bottom | family 3-5 | 3 plate |
| Pebbleback | `pebbleback` | grazer | 3 | 2 | 106 | shoal | bottom | herd 5-9 | 3 plate |
| Crownclam | `crownclam` | grazer | 3 | 2 | 94 | shoal | bottom | family 3-5 | 1 pearl |
| Knotfin | `knotfin` | grazer | 3 | 2 | 101 | current | bottom | herd 5-9 | 3 plate |
| Green Drifter | `greendrifter` | grazer | 3 | 2 | 124 | shelf | mid | herd 5-9 | 3 plate |
| Parrotbeak | `parrotbeak` | grazer | 3 | 2 | 66 | reef | mid | family 3-5 | 3 scale |
| Lace Slug | `laceslug` | grazer | 3 | 1 | 30 | reef | bottom | family 3-5 | 2 fiber |
| Pancake Turtle | `pancake` | grazer | 3 | 2 | 102 | mangrove, marsh | mid | herd 5-9 | 3 plate |
| Bog Whelk | `bogwhelk` | grazer | 3 | 1 | 34 | marsh | bottom | family 3-5 | 2 plate |
| Mosslantern | `mosslantern` | grazer | 4 | 2 | 99 | kelp | bottom | solitary | 2 pearl |
| Xuangui | `xuangui` | grazer | 5 | 2 | 150 | shelf, shoal, kelp | bottom | solitary | 6 plate |
| Stair Nautilus | `stairnautilus` | grazer | 6 | 2 | 70 | canyon | bottom | family 3-5 | 3 plate |
| Wall Clam | `wallclam` | grazer | 6 | 2 | 60 | canyon | bottom | family 3-5 | 3 pearl |
| Tombshell | `tombshell` | grazer | 10 | 3 | 182 | trench | abyss | herd 5-9 | 3 plate |
| Hawkbill Elder | `hawkbill` | grazer | 12 | 3 | 236 | shelf | mid | solitary | 6 plate |
| Leatherback | `leatherback` | grazer | 13 | 3 | 322 | current | mid | solitary | 6 plate |
| Lilyray | `lilyray` | forager | 1 | 1 | 53 | shelf, kelp, shoal | mid | family 3-5 | 2 fiber |
| Lantern Newt | `lanternnewt` | forager | 1 | 1 | 57 | shelf, kelp, shoal | mid | family 3-5 | 3 fiber |
| Pearltoad | `pearltoad` | forager | 1 | 1 | 55 | shelf | bottom | family 3-5 | 2 fiber |
| Leafskate | `leafskate` | forager | 1 | 1 | 66 | shelf | bottom | family 3-5 | 2 fiber |
| Honeygill | `honeygill` | forager | 1 | 1 | 47 | shelf | bottom | family 3-5 | 2 scale |
| Porchray | `porchray` | forager | 1 | 1 | 69 | shelf | bottom | family 3-5 | 3 fiber |
| Fernfrill | `fernfrill` | forager | 1 | 1 | 60 | kelp | bottom | family 3-5 | 2 fiber |
| Burrtail | `burrtail` | forager | 1 | 1 | 61 | kelp | bottom | family 3-5 | 2 fiber |
| Pollenmote | `pollenmote` | forager | 1 | 1 | 54 | kelp | bottom | family 3-5 | 2 fiber |
| Lacefin | `lacefin` | forager | 1 | 1 | 93 | kelp | bottom | pair 2-2 | 3 fiber |
| Pondcrown | `pondcrown` | forager | 1 | 1 | 65 | kelp | bottom | family 3-5 | 2 fiber |
| Opalray | `opalray` | forager | 1 | 1 | 73 | shoal | bottom | family 3-5 | 2 fiber |
| Tidelily | `tidelily` | forager | 1 | 1 | 58 | shoal | bottom | family 3-5 | 2 fiber |
| Seaglass Hopper | `seaglasshopper` | forager | 1 | 1 | 55 | shoal | bottom | family 3-5 | 2 scale |
| Brine Orchid | `brineorchid` | forager | 1 | 1 | 67 | shoal | bottom | family 3-5 | 3 fiber |
| Needle Eel | `needleeel` | forager | 1 | 1 | 60 | shoal | mid | family 3-5 | 2 fiber |
| Seamrunner | `seamrunner` | forager | 2 | 1 | 64 | current, canyon | mid | family 3-5 | 2 scale |
| Fernneedle | `fernneedle` | forager | 2 | 2 | 74 | current | deep | family 3-5 | 2 scale |
| Arrow Squid | `arrowsquid` | forager | 2 | 1 | 80 | current, canyon | mid | family 3-5 | 2 fiber |
| Wenyao | `wenyao` | forager | 2 | 1 | 130 | shelf, kelp, shoal | bottom | solitary | 4 scale |
| Barkbelly | `barkbelly` | forager | 3 | 2 | 100 | kelp | bottom | pair 2-2 | 3 plate |
| Silkwhip | `silkwhip` | forager | 3 | 2 | 102 | current | deep | pair 2-2 | 3 fiber |
| Copperkite | `copperkite` | forager | 3 | 2 | 127 | current, canyon | bottom | pair 2-2 | 3 scale |
| Cobalt Darter | `cobaltdarter` | forager | 3 | 2 | 83 | current, canyon | deep | family 3-5 | 2 scale |
| Windnewt | `windnewt` | forager | 3 | 2 | 82 | current | bottom | family 3-5 | 2 fiber |
| Coral Pipefish | `coralpipe` | forager | 3 | 1 | 52 | reef | mid | family 3-5 | 2 fiber |
| Garden Octopus | `gardenocto` | forager | 3 | 2 | 92 | kelp | mid | pair 2-2 | 3 fiber |
| Lantern Frog | `lanternfrog` | forager | 3 | 1 | 36 | mangrove, marsh | bottom | family 3-5 | 2 fiber |
| Flatwink | `flatwink` | forager | 3 | 2 | 70 | shoal | bottom | family 3-5 | 3 scale |
| Mist Newt | `mistnewt` | forager | 3 | 1 | 40 | marsh | bottom | family 3-5 | 2 fiber |
| Emberwisp | `emberwisp` | forager | 5 | 2 | 101 | trench, volcano | bottom | pair 2-2 | 2 fiber |
| Gloamtoad | `gloamtoad` | forager | 5 | 2 | 113 | trench | bottom | pair 2-2 | 3 plate |
| Duskbulb | `duskbulb` | forager | 5 | 2 | 75 | trench, volcano | deep | family 3-5 | 2 scale |
| Ranyi | `ranyi` | forager | 5 | 2 | 132 | kelp, shoal | bottom | solitary | 4 fiber |
| Xixi | `xixi` | forager | 5 | 2 | 112 | shelf, current | bottom | solitary | 6 scale |
| Dagonet | `dagonet` | forager | 5 | 2 | 140 | current, trench | bottom | solitary | 4 pearl |
| Stair Grouper | `bluegrouper` | forager | 6 | 2 | 118 | canyon | mid | pair 2-2 | 3 scale |
| Brinearch | `brinearch` | forager | 10 | 3 | 176 | trench | abyss | pair 2-2 | 3 plate |
| Stormtassel | `stormtassel` | forager | 11 | 3 | 174 | current | deep | solitary | 2 pearl |
| Chasm Glider | `chasmglider` | forager | 12 | 3 | 210 | canyon | mid | solitary | 6 fiber |
| Skycloak Manta | `skycloak` | forager | 13 | 3 | 382 | current | mid | solitary | 6 fiber |
| Ash Ray | `ashray` | forager | 16 | 3 | 96 | volcano | bottom | pair 2-2 | 4 fiber |
| Sand Fiddler | `sandfiddler` | bottom | 1 | 1 | 34 | shelf | bottom | family 3-5 | 2 plate |
| Sunstar | `sunstar` | bottom | 1 | 1 | 46 | shelf | bottom | family 3-5 | 2 plate |
| Hermit Chalkshell | `hermitchalk` | bottom | 1 | 1 | 42 | shoal | bottom | family 3-5 | 2 plate |
| Chalk Star | `chalkstar` | bottom | 1 | 1 | 38 | shoal | bottom | family 3-5 | 2 plate |
| Kelp Stalker | `kelpstalker` | bottom | 3 | 2 | 72 | kelp | bottom | pair 2-2 | 3 plate |
| Mud Baron | `mudbaron` | bottom | 3 | 2 | 92 | mangrove, marsh | bottom | pair 2-2 | 3 plate |
| Helmet Crab | `helmetcrab` | bottom | 3 | 2 | 112 | shoal | bottom | pair 2-2 | 3 plate |
| Trench Louse | `trenchlouse` | bottom | 5 | 2 | 122 | trench | bottom | pair 2-2 | 3 plate |
| Ledge Urchin | `ledgeurchin` | bottom | 6 | 1 | 36 | canyon | bottom | family 3-5 | 2 plate |
| Vent Crab | `ventcrab` | bottom | 16 | 2 | 64 | volcano | bottom | pair 2-2 | 3 plate |
| Bellmidge | `bellmidge` | drifter | 1 | 1 | 50 | shelf | mid | school 6-14 | 1 pearl |
| Moon Saucer | `moonsaucer` | drifter | 1 | 1 | 62 | shelf | mid | school 6-14 | 2 fiber |
| Inkveil | `inkveil` | drifter | 5 | 2 | 115 | trench | abyss | pair 2-2 | 3 fiber |
| Zhubie | `zhubie` | drifter | 5 | 2 | 88 | kelp, shoal | deep | solitary | 6 pearl |
| Tidespawn | `tidespawn` | drifter | 5 | 2 | 104 | trench, current | deep | solitary | 4 pearl |
| Eyebloom | `eyebloom` | drifter | 5 | 2 | 160 | trench, kelp | deep | solitary | 7 pearl |
| Lantern Comb | `lanterncomb` | drifter | 12 | 2 | 72 | ice | mid | pair 2-2 | 3 fiber |
| Kiln Bell | `kilnbell` | drifter | 16 | 2 | 58 | volcano | mid | school 6-14 | 3 fiber |
| Thumper Shrimp | `thumper` | ambusher | 3 | 2 | 44 | reef | bottom | solitary | 3 plate |
| Ribbonbud | `ribbonbud` | ambusher | 4 | 2 | 79 | shelf | mid | solitary | 2 pearl |
| Dewcoil | `dewcoil` | ambusher | 4 | 2 | 129 | kelp | deep | solitary | 2 pearl |
| Sandspool | `sandspool` | ambusher | 4 | 2 | 119 | shoal | deep | solitary | 2 pearl |
| Reed Caiman | `reedcaiman` | ambusher | 4 | 2 | 152 | mangrove, marsh | mid | solitary | 3 fiber |
| Plumethread | `plumethread` | ambusher | 5 | 2 | 159 | current | deep | solitary | 2 pearl |
| Heluo | `heluo` | ambusher | 5 | 2 | 190 | current, trench, kelp | deep | solitary | 7 fiber |
| Leaf Dragon | `leafdragon` | ambusher | 10 | 3 | 84 | kelp | mid | solitary | 6 fiber |
| Chimespine | `chimespine` | ambusher | 11 | 3 | 152 | trench | abyss | solitary | 2 pearl |
| Glassghost | `glassghost` | ambusher | 11 | 3 | 167 | trench | abyss | solitary | 2 pearl |
| Snapjaw | `snapjaw` | ambusher | 11 | 3 | 152 | kelp | mid | solitary | 6 plate |
| Lure Mother | `luremother` | ambusher | 11 | 3 | 162 | trench | mid | solitary | 3 pearl |
| Stairwatcher | `stairwatcher` | ambusher | 11 | 3 | 132 | canyon | mid | solitary | 6 pearl |
| Whisker King | `whiskerking` | ambusher | 12 | 3 | 204 | mangrove | mid | solitary | 6 fiber |
| Frost King Crab | `frostking` | ambusher | 12 | 3 | 182 | ice | deep | solitary | 6 plate |
| Stilt Crab | `stiltcrab` | ambusher | 13 | 3 | 262 | shoal | deep | solitary | 6 plate |
| Slag Eel | `slageel` | ambusher | 20 | 4 | 128 | volcano | mid | solitary | 7 pearl |
| Gulper | `gulper` | ambusher | 22 | 4 | 222 | trench | mid | solitary | 4 pearl |
| Lionfin | `lionfin` | hunter | 3 | 2 | 72 | reef | mid | pair 2-2 | 3 fiber |
| Sedge Pike | `sedgepike` | hunter | 3 | 2 | 104 | marsh | mid | pair 2-2 | 3 scale |
| Ribbonscale | `ribbonscale` | hunter | 4 | 2 | 150 | shelf, kelp, current, trench, canyon | deep | solitary | 2 pearl |
| Flintjaw | `flintjaw` | hunter | 4 | 2 | 141 | shoal | deep | solitary | 4 plate |
| Foamcrest | `foamcrest` | hunter | 4 | 2 | 137 | current | mid | pair 2-2 | 3 fiber |
| Ravel Runner | `ravelrunner` | hunter | 4 | 2 | 132 | current | mid | pair 2-2 | 3 scale |
| Cloak Squid | `cloaksquid` | hunter | 5 | 2 | 142 | trench | mid | pair 2-2 | 3 fiber |
| Glow Shark | `glowshark` | hunter | 5 | 2 | 122 | trench | mid | pair 2-2 | 3 fiber |
| Chiru | `chiru` | hunter | 5 | 2 | 96 | shelf, kelp | deep | solitary | 4 fiber |
| Bowrider | `bowrider` | hunter | 10 | 3 | 192 | current | mid | herd 5-9 | 4 fiber |
| Reef Prowler | `reefprowler` | hunter | 12 | 3 | 214 | reef | mid | solitary | 6 fiber |
| Sailspear | `sailspear` | hunter | 12 | 3 | 232 | current | mid | solitary | 6 scale |
| Ice Seal | `iceseal` | hunter | 12 | 2 | 142 | ice | mid | herd 5-9 | 3 fiber |
| Narwhal | `narwhal` | hunter | 23 | 4 | 382 | ice | mid | solitary | 4 pearl |
| Cairnback | `cairnback` | apex | 14 | 3 | 690 | shelf, kelp, current, trench | deep | solitary | 6 plate |
| Moonmason | `moonmason` | apex | 14 | 3 | 331 | trench | abyss | solitary | 5 plate |
| Velvetmaw | `velvetmaw` | apex | 14 | 3 | 291 | trench | abyss | solitary | 5 plate |
| Kun | `kun` | apex | 14 | 3 | 880 | current, trench | deep | solitary | 12 plate |
| Rootwater Crocodile | `rootcroc` | apex | 23 | 4 | 332 | mangrove | mid | solitary | 7 fiber |
| Hammerhead | `hammerhead` | apex | 23 | 4 | 302 | current | mid | solitary | 7 fiber |
| Snow Whale | `snowwhale` | apex | 23 | 4 | 422 | ice | mid | solitary | 4 pearl |
| Sleeper Shark | `sleepershark` | apex | 38 | 5 | 462 | ice | mid | solitary | 8 fiber |
| Obsidian Shark | `obsidianshark` | apex | 38 | 5 | 260 | volcano | mid | solitary | 8 pearl |
| Ribbon King | `ribbonking` | apex | 40 | 5 | 600 | trench | mid | solitary | 8 scale |
| Sounding Whale | `soundingwhale` | apex | 40 | 5 | 820 | trench | mid | solitary | 8 fiber |
| Deep Arm | `deeparm` | apex | 40 | 5 | 520 | trench | mid | solitary | 4 pearl |

Legends (the twelve one-of-a-kind animals) have a role and a level too, but are not dealt by this model: each keeps to
a landmark. Bosses, pirates, the trading junk and the Rust Wardens are not part of it at all.

## 2. Every place has a danger level

`level = distance part + water part`, between 1 and 50.

- Distance: 1 at the mooring rising to 5 at 1000 units, then one more for every 250 units. The cap of 50 is reached
  about 12,000 units out.
- Water: Coral Garden -1; Sunwash Shelf, Kelpwater, Chalk Shoals, Reedmere 0; Rootwater +1; Ravel Current and the
  Sunken Stair +2; Frostmere +3; Blackglass Trench +4; Cinderwater +6.
- The first 600 units are held at level 3 or less whatever the water, and the hold is let go gradually (level 7 is
  possible only from 800).

An animal dealt at a place gets the place's level, one or two either way, never less than its species' own level.

| Water | id | Danger shift | First found at level | Groups per chunk | Lives here (weakest first) |
|---|---|---|---|---|---|
| Sunwash Shelf | `shelf` | 0 | 1 | 1.6 | Reef Fry 1, Bluebell Tang 1, Sunbutton 1, Clovershell 1, Silversprig 1, Splitfin 1, Lilyray 1, Lantern Newt 1, Pearltoad 1, Leafskate 1, Honeygill 1, Porchray 1, Sand Fiddler 1, Sunstar 1, Bellmidge 1, Moon Saucer 1, Green Drifter 3, Ribbonbud 4, Ribbonscale 4, Hawkbill Elder 12, Cairnback 14 |
| Kelpwater | `kelp` | 0 | 1 | 1.8 | Reef Fry 1, Tangle Bass 1, Lilyray 1, Lantern Newt 1, Fernfrill 1, Burrtail 1, Pollenmote 1, Lacefin 1, Pondcrown 1, Mossback 3, Rootshoe 3, Mossmunch 3, Barkbelly 3, Garden Octopus 3, Kelp Stalker 3, Mosslantern 4, Dewcoil 4, Ribbonscale 4, Leaf Dragon 10, Snapjaw 11, Cairnback 14 |
| Chalk Shoals | `shoal` | 0 | 1 | 1.6 | Reef Fry 1, Drifturchin 1, Lilyray 1, Lantern Newt 1, Opalray 1, Tidelily 1, Seaglass Hopper 1, Brine Orchid 1, Needle Eel 1, Hermit Chalkshell 1, Chalk Star 1, Mossback 3, Chalkstrider 3, Pebbleback 3, Crownclam 3, Flatwink 3, Helmet Crab 3, Sandspool 4, Flintjaw 4, Stilt Crab 13 |
| Ravel Current | `current` | 2 | 2 | 1.3 | Skipjack Glider 2, Seamrunner 2, Fernneedle 2, Arrow Squid 2, Mossback 3, Knotfin 3, Silkwhip 3, Copperkite 3, Cobalt Darter 3, Windnewt 3, Ribbonscale 4, Foamcrest 4, Ravel Runner 4, Plumethread 5, Bowrider 10, Stormtassel 11, Sailspear 12, Leatherback 13, Skycloak Manta 13, Cairnback 14, Hammerhead 23 |
| Blackglass Trench | `trench` | 4 | 5 | 1.1 | Ribbonscale 4, Emberwisp 5, Gloamtoad 5, Duskbulb 5, Trench Louse 5, Inkveil 5, Cloak Squid 5, Glow Shark 5, Tombshell 10, Brinearch 10, Chimespine 11, Glassghost 11, Lure Mother 11, Cairnback 14, Moonmason 14, Velvetmaw 14, Gulper 22, Ribbon King 40, Sounding Whale 40, Deep Arm 40 |
| Coral Garden | `reef` | -1 | 3 | 2.0 | Ember Clown 3, Sunflake 3, Parrotbeak 3, Lace Slug 3, Coral Pipefish 3, Thumper Shrimp 3, Lionfin 3, Reef Prowler 12 |
| Rootwater | `mangrove` | 1 | 12 | 1.9 | Spitfish 3, Mudskipper 3, Pancake Turtle 3, Lantern Frog 3, Mud Baron 3, Reed Caiman 4, Whisker King 12, Rootwater Crocodile 23 |
| Frostmere | `ice` | 3 | 12 | 1.3 | Glassfin 12, Frost Krill 12, Lantern Comb 12, Frost King Crab 12, Ice Seal 12, Narwhal 23, Snow Whale 23, Sleeper Shark 38 |
| Cinderwater | `volcano` | 6 | 16 | 1.2 | Emberwisp 5, Duskbulb 5, Cinder Fry 16, Ash Ray 16, Vent Crab 16, Kiln Bell 16, Slag Eel 20, Obsidian Shark 38 |
| Reedmere | `marsh` | 0 | 3 | 2.0 | Spitfish 3, Mudskipper 3, Pancake Turtle 3, Bog Whelk 3, Lantern Frog 3, Mist Newt 3, Mud Baron 3, Sedge Pike 3, Reed Caiman 4 |
| The Sunken Stair | `canyon` | 2 | 6 | 1.6 | Skipjack Glider 2, Seamrunner 2, Arrow Squid 2, Copperkite 3, Cobalt Darter 3, Ribbonscale 4, Stair Nautilus 6, Wall Clam 6, Stair Grouper 6, Ledge Urchin 6, Stairwatcher 11, Chasm Glider 12 |

## 3. What is dealt, and how many

For a point, every species of that water is weighed:

- If its own level is **above** the place: a bell that falls to nothing within about five levels, plus a thin tail (3
  in 100 of a full share). That tail is why you now and then meet something you cannot catch yet.
- If its own level is **at or below** the place: it lives here. Species whose own level is nearest the place are a
  little commoner, so far water is not near water with bigger numbers.
- Common 1, Uncommon 0.6, Rare 0.3, Colossal 0.12.
- Inside 600 of home: nothing that needs more than the second rod, nothing fierce, no ambushers, hunters or apex animals.
  Hunters come in gradually between 600 and 1000.

Then the **pyramid of numbers** sets how the groups are shared between roles (where every role is present): shoalers
26, grazers 24, foragers 17, bottom 14, drifters 8, ambushers 5, hunters 4.5, apex 1.5 in a hundred. Each water bends
that a little (reef: more shoalers and grazers; shoals and cinder water: more bottom life; trench: more drifters and
hunters, few grazers; mangrove and marsh: more ambushers; current and ice: more hunters). A predator role only gets its
share where predators of that level exist and where there is prey: with nothing to eat there are no hunters.

An **apex** animal can only be dealt into one chunk in four, one to a chunk at most (measured: about 1 chunk in 80
holds one, none inside 2000 of home).

**How many**: a chunk is 610 units across. Each water has a density (reef and marsh 3.4, mangrove 3.2, kelp 3.0, shelf,
shoals and canyon 2.6, current and ice 2.2, cinder water 2.0, trench 1.8), multiplied by 0.6 because animals now come
in groups, and by how *lively* that stretch of sea is (section 7). Measured: about 1.5 groups and 4 to 5 animals to a
chunk on average, with some chunks empty.

What that comes to at a few places:

| Where | Level | Mutants | Pyramid (share of groups) | Commonest |
|---|---|---|---|---|
| Sunwash Shelf at 300 | 2 | 3% | shoaler 29, grazer 27, forager 19, bottom 16, drifter 9 | Reef Fry 15%, Bluebell Tang 15%, Sand Fiddler 8%, Sunstar 8% |
| Sunwash Shelf at 1500 | 7 | 4% | shoaler 27, grazer 25, forager 18, bottom 15, drifter 8, ambusher 4, hunter 3 | Reef Fry 14%, Bluebell Tang 14%, Sand Fiddler 7%, Sunstar 7% |
| Kelpwater at 1500 | 7 | 4% | shoaler 27, grazer 32, forager 18, bottom 15, ambusher 5, hunter 3 | Reef Fry 27%, Kelp Stalker 15%, Tangle Bass 10%, Mossback 6% |
| Ravel Current at 1500 | 9 | 4% | shoaler 38, grazer 29, forager 21, ambusher 4, hunter 8, apex 0 | Skipjack Glider 38%, Mossback 13%, Knotfin 13%, Plumethread 4% |
| Coral Garden at 4000 | 16 | 8% | shoaler 38, grazer 33, forager 19, ambusher 5, hunter 5 | Lace Slug 20%, Coral Pipefish 19%, Ember Clown 19%, Sunflake 19% |
| Blackglass Trench at 4000 | 21 | 8% | grazer 17, forager 24, bottom 20, drifter 20, ambusher 10, hunter 8, apex 1 | Inkveil 20%, Trench Louse 20%, Tombshell 17%, Emberwisp 7% |
| Reedmere at 4000 | 17 | 8% | shoaler 27, grazer 25, forager 25, bottom 14, ambusher 6, hunter 4 | Bog Whelk 16%, Mud Baron 14%, Spitfish 13%, Mudskipper 13% |
| The Sunken Stair at 4000 | 19 | 8% | shoaler 30, grazer 28, forager 20, bottom 16, ambusher 3, hunter 2 | Skipjack Glider 30%, Ledge Urchin 16%, Stair Nautilus 14%, Wall Clam 14% |
| Frostmere at 9000 | 40 | 12% | shoaler 70, drifter 15, ambusher 2, hunter 10, apex 3 | Glassfin 35%, Frost Krill 35%, Lantern Comb 15%, Ice Seal 6% |
| Cinderwater at 9000 | 43 | 20% | shoaler 33, forager 21, bottom 32, drifter 10, ambusher 3, apex 1 | Cinder Fry 33%, Vent Crab 32%, Kiln Bell 10%, Emberwisp 8% |
| Blackglass Trench at 9000 | 41 | 12% | grazer 17, forager 24, bottom 20, drifter 20, ambusher 10, hunter 8, apex 2 | Inkveil 20%, Trench Louse 20%, Tombshell 17%, Emberwisp 7% |

## 4. Mutants and shinies

- **Shiny** (`entity.shiny`): about 1 in 25 everywhere, as before. Gives 1 glimmer.
- **Mutant** (`entity.strain`, a whole number from 1 to 65535 that the renderer can use as a seed for a different body
  and colours): 3 in 100 near home, rising evenly to 12 in 100 by 6600 units out, and 20 in 100 in Cinderwater whatever
  the distance. A mutant is one level higher and gives half as much material again (rounded up) and 8 more experience.
- Inside a glowing **bloom** (section 8) both are four times as likely.

## 5. Company, size and age

Every dealt animal has `age` ('baby', 'adult' or 'alpha'), a real `size` and `scaleOf` (= size / species size), a
`group` id (its leader's id) and, if it follows someone, `leader`.

| Age | Size beside the species' size | Level | On the line | Gives |
|---|---|---|---|---|
| baby | 0.45 to 0.65 | 2 lower (never below 1) | a fight (if there is one) is 0.6 as long | half the material (at least 1), half the experience |
| adult | 0.85 to 1.15 | as dealt | as section 6 | as the species |
| alpha | 1.35 to 1.6 | 3 higher | always a fight, half as long again, the line loads a quarter faster; leaves a trophy | double material, double experience |

| Habit | Who has it | What is dealt |
|---|---|---|
| solitary | rare animals, ambushers, apex animals | one |
| pair | larger foragers and bottom animals, larger jellies, hunters | two adults |
| family | small grazers, foragers and bottom animals | one adult and 2 to 4 young |
| school | shoalers and small jellies | 6 to 14 of one size. A species the renderer already draws as a shoal (`data.shoal`, Reef Fry) is one body |
| herd | grazers of size 100 and over, dolphins and seals | a leader, 3 to 6 adults and 1 or 2 young |

The one in front is an **alpha** in one group in twelve, and in one herd in three (measured: 10 to 12 groups in a
hundred are alpha-led). Followers keep a place of their own beside the leader, take fright when it does, rest when it
rests, and hurry to catch up if left behind (this is the old wander-about-a-patch movement with the patch moved onto the
leader, not a second system). **Catch the leader and the group scatters.** **Hook or harpoon a baby whose leader is an
alpha and the alpha rams the hull once** (8 to 24 damage by its level; a `charge` event says so).

## 6. The line: a tug of war, and only with the strong

The arrow-key reel is gone. When a hook sets (or a harpoon holds):

- **An animal whose level is no higher than the player's comes straight in**: the `catch` event, as before. This is
  nearly everything in water the player has outgrown.
- **Anything stronger fights**: a higher level, any legend, any alpha, any colossal animal.
  `state.reel = { id, species, name, level, x, y, pull: [dx, dy], stamina: 1, tension: 0, gap, age, seconds, elapsed, hauled, reach, ... }`.
  `pull` is a unit vector in world axes: the way the animal is running. `stamina` is the animal's (1 to 0), `tension` the
  line's (0 to 1), `gap` its levels above the player, `age` 'baby', 'adult' or 'alpha', `seconds` roughly how long it
  takes, `x, y` where it is now. Never saved.

The boat is sailed as usual, at 0.7 of its speed (it was 0.3 and the keys were taken away). What counts is which way it
is going compared with `pull`:

| The boat | Stamina | Tension |
|---|---|---|
| sails against the pull (dot under -0.3; full effect from -0.8) | drains: `1 / seconds` a second, times the helps below | falls 0.12 a second for the first 3 s of a haul, then **rises** 0.07 + 0.008 x gap a second |
| sails across it | comes back slowly | holds |
| sits still (under 30 units a second) | comes back | rises 0.16 + 0.02 x gap a second (x1.25 alpha, x1.4 legend) |
| sails with it (dot over 0.3) | comes back | rises half as fast again |

- **Ease off**: a haul kept up past 3 s loads the line. Letting the boat run down under six tenths of its speed for about
  half a second wipes the count. A hard turn of the animal does it by accident, which is why short fights never need it.
- **Seconds** (of sailing dead against it with a plain rod): `4.5 + 2.6 x gap`, x1.5 alpha, x2 legend (x1.2 other rare),
  x1.3 colossal, x1.15 shiny, half as long again for each rod level short of the one it needs, x0.6 baby, x0.8 in a frenzy; between 3 and 75.
  Gap 1 is 7 s, gap 2 is 10 s, gap 8 is 25 s, a legend at the player's own level 9 s, an alpha at it 7 s.
- **Helps** (added together, multiply the drain): 1, +0.05 for each rod rank past the first, +0.15 for the animal's own
  bait, +0.1 for a hook set on the splash, + the worn rod's `reel` (0.1 to 0.75), + a Line biter companion (0.25).
- **Its wind**: off the haul it gets back `(0.5 + 0.1 x gap) / seconds` a second: a second lost costs half a second
  against an easy one and a second and a half against one ten levels up.
- **It turns** every 1.2 to 3 s (1.2 to 1.6 from gap 9 up), by 60 to 90 degrees at gap 0 and up to 150 at gap 9+,
  never back through the boat: `{type:'reel', stage:'turn', pull, x, y}`.
- **It really swims**: along `pull` at 40 to 120 units a second (slower as it tires), out to the line's length (`reach`:
  220, or 60 past where it was hooked); there the boat drags it along. It leans on the boat a little (8 to 22 units a second).
- **Stamina 0**: landed, `catch`. **Tension 1**, or the animal more than 70 past the line's length (only a boat thrown
  somewhere else manages that): `escape` with reason `break`. A fierce animal hits the hull as it goes (5 + 5 x ferocity
  if the rod was too light, 3 + 3 x ferocity otherwise).

Measured with a simulated player who steers against the pull 0.25 s late and eases off when the line is half loaded
(12 fights each, player level 20, fourth rod): gap 1 lands in 6 s, gap 2 in 9 s, gap 4 in 17 s, gap 8 in 34 s, gap 12
in 58 s, all 12 of 12. The same player reacting 0.6 s late lands gap 4 in 23 s and **loses every gap 8 and gap 12**.
One who never eases off lands gap 8 but loses every gap 12. Sitting still loses a gap-2 fish in 5 s, sailing with it in 3.5 s.

- Whether the hook sets at all is still a small roll: 0.5 + half the species' own chance + 0.4 x timing + bait, boat,
  rod and companion luck, -0.1 for each rod level short, between 0.2 and 0.98.
- The harpoon follows the same rule: a heavy animal no stronger than the player is landed by the throw; a stronger one
  is on the harpoon line (`state.line.harpoon`) and has to be fought. Legends over size 140 are therefore fights too.
- `world.reelPlan(entity)` gives `{ fight, gap, seconds }`. `world.reel()` still exists, does nothing and returns false.
- A `catch` carries `size` (the individual's), `big` (an alpha, or 140 and over: the camera pulls back for it) and
  `trophy` (section 12).

Events: `{type:'reel', stage:'start', species, name, level, gap, age, seconds, pull, x, y}`, `{type:'reel', stage:'turn', pull, x, y}`,
then `catch` or `escape`. There is no 'hit' or 'miss' any more.

## 7. Spacing: how often things come round

The sea was the same everywhere: a shop, a fort, a raider and a ruin every few seconds of sailing. The table is a
census over four seeds, before and after. "One every N units" assumes the boat notices things 400 to either side. The
first boat does 146 units a second, the fastest about 530, so **the whole map is small in time**: 3000 units is 20
seconds in the first boat.

Before:

```
== before ==  (per 100 chunks | one every N units sailed, 800-wide view | one every N seconds at 146 u/s)
in3000 chunks 304
    animals           263.2 |     177 |     1 s
    corsair             2.3 |   20199 |   138 s
    digs               42.8 |    1088 |     7 s
    fort                5.9 |    7855 |    54 s
    island:chest       10.5 |    4419 |    30 s
    island:fort         5.9 |    7855 |    54 s
    island:trader       2.6 |   17674 |   121 s
    island:turtles      6.6 |    7070 |    48 s
    islands            48.7 |     955 |     7 s
    landmarks          35.5 |    1309 |     9 s
    legend             16.4 |    2828 |    19 s
    merchant            3.3 |   14140 |    97 s
    pirate groups       9.9 |    4713 |    32 s
    raider              9.5 |    4876 |    33 s
    sleeper/boss        3.0 |   15711 |   108 s
3000-9000 chunks 2448
    animals           253.8 |     183 |     1 s
    corsair             1.4 |   32532 |   223 s
    digs               42.6 |    1091 |     7 s
    flagship            0.4 |  126512 |   867 s
    fort                3.5 |   13395 |    92 s
    island:chest        5.8 |    7962 |    55 s
    island:fort         3.5 |   13395 |    92 s
    island:trader       3.2 |   14597 |   100 s
    island:turtles      5.5 |    8497 |    58 s
    islands            37.6 |    1238 |     8 s
    landmarks          33.9 |    1370 |     9 s
    legend             10.1 |    4610 |    32 s
    merchant            3.3 |   14233 |    97 s
    pirate groups       5.4 |    8692 |    60 s
    raider              6.5 |    7161 |    49 s
    sleeper/boss        4.1 |   11273 |    77 s
nearest shop from a random point in3000 median 1011 p90 1879 max 2523 -> seconds at 146 u/s: 7 / 13 / 17
nearest shop from a random point 3000-9000 median 1135 p90 2103 max 4221 -> seconds at 146 u/s: 8 / 14 / 29
closest two forts: 404  hostiles inside 700 of home: 0
```

After:

```
== after ==  (per 100 chunks | one every N units sailed, 800-wide view | one every N seconds at 146 u/s)
in3000 chunks 304
    animals           461.5 |     101 |     1 s
    digs               27.6 |    1683 |    12 s
    fort                1.6 |   28279 |   194 s
    island:chest        7.2 |    6427 |    44 s
    island:fort         1.6 |   28279 |   194 s
    island:trader       1.6 |   28279 |   194 s
    island:turtles      9.5 |    4876 |    33 s
    islands            48.7 |     955 |     7 s
    landmarks          21.7 |    2142 |    15 s
    legend              6.3 |    7442 |    51 s
    merchant            0.7 |   70698 |   484 s
    pirate groups       0.7 |   70698 |   484 s
    raider              0.7 |   70698 |   484 s
    sleeper/boss        3.0 |   15711 |   108 s
3000-9000 chunks 2448
    animals           417.9 |     111 |     1 s
    corsair             2.9 |   16266 |   111 s
    digs               24.5 |    1898 |    13 s
    flagship            0.7 |   66977 |   459 s
    fort                1.3 |   36729 |   252 s
    island:chest        4.0 |   11501 |    79 s
    island:fort         1.3 |   36729 |   252 s
    island:trader       1.1 |   40664 |   279 s
    island:turtles      5.5 |    8434 |    58 s
    islands            37.6 |    1238 |     8 s
    landmarks          19.0 |    2449 |    17 s
    legend              3.3 |   13885 |    95 s
    merchant            0.9 |   54219 |   371 s
    pirate groups       7.3 |    6397 |    44 s
    raider             10.8 |    4313 |    30 s
    sleeper/boss        4.1 |   11273 |    77 s
nearest shop from a random point in3000 median 1559 p90 2456 max 3134 -> seconds at 146 u/s: 11 / 17 / 21
nearest shop from a random point 3000-9000 median 2063 p90 3979 max 6985 -> seconds at 146 u/s: 14 / 27 / 48
closest two forts: 1494  hostiles inside 700 of home: 0
```

What was changed, and why:

- **Shops.** Island trader's landings: 10 in 100 featured islands down to 4. The Kettle & Shell: was 5.5 chunks in
  100 at random, now exactly one to every block of 10 x 10 chunks (`TRADE_CELL`), in a chunk the block picks, so there
  is always one within a block's diagonal. Nearest shop from a random point: median about 1100 before, 1500 to 2100
  now, worst case about 7000 (48 s in the first boat). The targets given were "within 2 to 3 minutes inside 3000 and 4
  to 6 minutes beyond". As upper limits both are met with a great deal to spare, because the boat is fast; making a
  shop literally four minutes away would mean one every 35,000 units. To push further, raise `TRADE_CELL`.
- **Forts.** A fort can only stand in one chunk of every three each way and never within 1100 of home. Closest two
  forts: 404 before, 1494 now (the rule guarantees at least 1342). About a third as many.
- **Pirates.** Before: a raider group in a quarter of all Ravel Current chunks and a fifth of far kelp chunks, the same
  everywhere: one every 30 to 60 seconds. Now: almost none in ordinary water (one lone raider to about 80 chunks of
  open water: inside 3000 that is one about every 8 minutes of straight sailing) and **pirate waters**: patches a few
  thousand units across (`world.piracyAt(x, y)`, also `ecology().pirates`, 0 to 1), none inside 2600 of home, where
  most chunks hold raiders, a cutter (past 1600) or a flagship with its fleet (past 3000). The danger is a place.
- **Nothing hostile inside 700 of home**: pirates and forts are not dealt inside 1100.
- **Chests** on islands: 20 in 100 featured islands down to 14. **Digs**: 6 chunks in 10 down to 4.5. **Landmarks**: 4
  in 10 down to 3; a legend at a landmark 6 in 10 down to 3.5 (one came round every 20 to 30 seconds). **Flotsam**:
  five things always adrift near the boat down to three. **Sleepers**: unchanged (three trench blocks in ten, past 2200).
- **Quiet and rich water** (`world.livelyAt(x, y)`, 0.3 to 1.35): a very slow field. Where it is low there is a third
  of the usual life, few wrecks, no ruins and one piece of flotsam; where it is high there is a third more life. The
  first 1200 from home are never quiet.

## 8. Chance events and weather

`state.event` is null or `{ id, kind, x, y, radius, age, life, ... }`. One at a time; the first comes 90 to 150
seconds into a session, the next 2 to 4 minutes after the last one ended; never at a mooring, inside 700 of home, in a
boss fight, with a fish on, or before level 2; never the same kind twice running. Each lasts 40 to 120 seconds and ends
early if the boat leaves it 1500 behind. `{type:'event', kind, stage:'start'|'end', x, y, life, radius, reward}` is sent at
both ends. `world.startEvent(kind)` forces one for testing.

| Kind | Where | What happens | What it is worth |
|---|---|---|---|
| `frenzy` | anywhere with small fish | 8 small fish (3 shoal bodies) in a tight ball, always up, with a local hunter under them | hooks set more easily (+0.25), a fight is a fifth shorter, catches give half as much experience again |
| `migration` | waters with animals of size 100+, level 3+ | 5 to 7 of one kind cross ahead of the bow in a line at 52 units a second; two alphas, two young | the alphas (double material and experience) |
| `bloom` | anywhere | a glowing patch 280 across: everything in it comes up more, and shinies and mutants are four times as likely | glimmer and mutant catches |
| `storm` | past 900 | `state.storm` rises to 1 over 12 s and falls over the last 12; every 4 s at over 110 units a second the hull takes 2; rare animals come up, and one rare animal of that water is brought in | a rare catch |
| `ghost` | past 900, level 3+ | a derelict drifts by (a dig site with `ghost: true`); come alongside and hold E | a curio for certain, or (level 4+, 45 in 100) it was bait and two raiders come out |
| `whirlpool` | current, trench, canyon, past 1200, level 5+ | the sea turns: the hull is drawn in and round (strongest half way in); inside 150 the hull takes 3 every 3 s | a relic one tier better than the water's, at its eye |
| `bottle` | anywhere | a message bottle (flotsam with `message: true`) | it marks the nearest site on the sea floor (`dig.marked`), which then pays double crowns and a pearl |
| `merchantInTrouble` | open water past 1500, level 6+ | The Kettle & Shell with two raiders on it (three from level 15) | 60 + 10 x level crowns, a pearl, and `state.favour`: the next hull repair is free |

`state.weather = { kind, amount, storm, wind: [x, y] }`. The kind comes from the water under the boat and the clime
field, the amount from a slow field that drifts with time, so it comes and goes; one kind fades out before the next
fades in. Frostmere: snow. Cinderwater: ash. Reedmere: mist or fireflies. Rootwater and Kelpwater: rain often, mist
when it is dry. Coral Garden, shelf and shoals: clear, with petals (reef, warm) or leaves (cool) near an island, rain
seldom. Current, trench and the Stair: clear, rain now and then. A storm makes it rain (snow where it is cold and far).

## 9. The three new waters

- **Cinderwater** (`volcano`): hot spots in the sea floor, none inside 2600, as common as they get by 3800 (2 to 5 in
  100 of the far sea). Level +6, mutants 20 in 100, ash in the air. Cinder Fry, Vent Crab, Kiln Bell, Ash Ray, Slag Eel,
  Obsidian Shark; Emberwisp and Duskbulb from the trench.
- **Reedmere** (`marsh`): where warm low water gets shallowest. It lies inside Rootwater and takes the place of chalk
  shoal where the clime is low, so the way in is shelf, then roots, then reeds. Islands stand in it. Mist Newt, Bog
  Whelk, Sedge Pike; Lantern Frog, Mudskipper, Spitfish, Reed Caiman, Mud Baron and the Pancake Turtle from Rootwater.
- **The Sunken Stair** (`canyon`): a fault that follows one contour of a very slow field, so it is a long winding line
  one or two hundred units wide through shelf, reef and kelp. Level +2. Ledge Urchin, Stair Nautilus, Wall Clam, Stair
  Grouper, Chasm Glider, Stairwatcher; gliders, darters, squid and Ribbonscale from the current.

## 10. Materials

Ten became six. Chitin is now shell plate and hide is now sinew & fiber, one for one. Ink and frost glass became pearls
from rare or strong animals (half as many) and fiber or scales from common ones; an old save's ink and frost glass turn
into pearls at two for one.

| Material | Comes from | Spent on |
|---|---|---|
| Scales (`scale`) | small and common fish | first sail, shallow hull, field lens, Deck Cannon, the first hulls, Koi Rider, Dragon Barque |
| Sinew & fiber (`fiber`) | newts, rays, eels, jellies, sharks, crocodiles, whales | sails, Braced and Leviathan keel, Chain Battery, fast hulls and mounts |
| Shell plates (`plate`) | turtles, crabs, shrimps, stars, shelled things | keels, guns up to the Culverin, heavy hulls |
| Tide pearls (`pearl`) | rare animals, deep and cold animals, relics, caches | everything late: Skysilk Sail, Leviathan Keel, guns from the Loader up, the last hulls |
| Salvage (`salvage`) | sunk raiders, wrecks, crates | guns and warships |
| Glimmer (`glimmer`) | shiny catches, now and then a chest or a find | decorations, The Hushwater |

## 11. The companion: one, with a skill

Three befriended animals used to circle the boat and do nothing. Now there is **one**, and its kind decides what it is for.

- `state.friends`: every species befriended (saved). `state.companion`: the one swimming with the boat, or null (saved).
  `state.escort` holds at most one body. `FLEET_MAX` is 1. An old save's `fleet` becomes `friends` and its first member the companion.
- `interact('befriend', id)` takes one from the hold as before, and makes it the companion only if there is none.
  `interact('companion', id)` switches ('' or null for no one; `companion` event). `interact('fleet', id)` still works and toggles.
- `HushWorld.companionSkill(id)` gives `{ key, name, text, icon, stat, value }`; `HushWorld.skills` is the table. A **rare**
  companion gives half as much again, a **legend** twice.

| Skill | Who | What it does (ordinary animal) | Species |
|---|---|---|---|
| Shellback (`shellback`) | turtles | +20% hull | 3 |
| Digger (`digger`) | crabs, shrimps | The winch raises finds 40% faster | 9 |
| Line biter (`linebiter`) | eels, pipefish and other long ones | A fish on the line tires 25% faster | 11 |
| Lucky school (`luckyschool`) | ordinary fish | +8% chance that a hook sets | 28 |
| Slipstream (`slipstream`) | rays | +10% boat speed | 9 |
| Lantern (`lantern`) | jellies | Rare and shiny animals are spotted from 50% further away | 8 |
| Blood in the water (`blood`) | sharks and fish with teeth | +20% shot damage | 3 |
| Leviathan's lee (`lee`) | whales and seals | Storm seas and rams do 30% less harm | 1 |
| Quick study (`quickstudy`) | frogs, newts, toads | +15% experience | 17 |
| Ink cloud (`inkcloud`) | squid and octopus | Raiders see the boat from 30% less far and lose it sooner | 3 |
| Pearl sense (`pearlsense`) | clams, nautiluses, urchins, snails | About one catch in 4 comes with a pearl | 14 |
| Warden (`warden`) | crocodiles | Every 12 seconds it rams one attacker for 3 damage | 1 |
| Mender (`mender`) | stars and slugs | The hull mends by 1 every 4 seconds at sea | 3 |

How each is applied: Shellback multiplies the whole maximum hull (the hull keeps its fraction when companions are swapped,
so swapping mends nothing); Digger divides winch time; Line biter adds to the fight's helps; Lucky school adds to every
hooking and harpoon chance; Slipstream multiplies boat speed; Lantern stretches the 430 `spot` radius; Blood in the water
multiplies each shot; Leviathan's lee cuts raider rams, an alpha's ram and storm seas, not shells or sleepers' blows; Quick
study multiplies all experience; Ink cloud shrinks every raider's sight (and the 1.7 x sight at which it gives up); Pearl
sense rolls for +1 pearl on every catch; Warden wounds the nearest alerted raider inside 300 every 12 s (`ward` event); Mender
adds hull while at sea.

## 12. Trophies and the forge

**Trophies** (`state.trophies[id]`, a count, saved). One drops, and the event says `trophy: id`, when the boat
- lands a legend, an alpha, or anything of size 140 or more (`catch`): keyed by species;
- kills a sleeper or a lair boss (`slain`): keyed by species (`drowncoil`, `knotmother`, `palechoir`, `custodian`, `keptone`, `hundredth`);
- sinks The Gallows Tide (`gallows`), a Corsair Cutter (`corsair`) or a Raider Fort (`fort`) (`sunk`). Wreckrunners leave nothing.

**The forge** (`HushWorld.forge`, 24 items) makes the Lamplighter's four big pieces of kit: `rod`, `hat`, `mask`, `robe`,
a ladder of six each. Each item is `{ id, slot, rung, name, text, level, needs: { crowns, materials, trophies }, stats, from, look: { style, color, accent } }`.
A rung needs the one below it, is built at any port (`interact('forge', id)`, `forge` event), is put on at once, and
**replaces** the rung below: the numbers are each rung's own. `state.forged` is what is owned, `state.worn = { rod, hat, mask, robe }`
what is on. `interact('wear', id)` puts an owned piece on; `interact('wear', 'hat=')` takes that slot off.
`HushWorld.forgeState(state)` gives `{ id, owned, worn, can, missing }` for every item; `missing` holds `level`, `from`,
`crowns`, material ids, `trophy:<id>` and `port`.

What the stats do: `reel` adds to the fight's helps; `luck` to every hooking chance; `hull` is flat points of maximum hull;
`armor` takes that share off every blow (capped at 0.6 with anything else); `xp` multiplies experience; `sight` stretches
the spotting radius; `quiet` adds to the hull's own (wary animals let the boat closer); `speed` and `damage` multiply boat
speed and each shot. They add to the hull's numbers and to the companion's skill.

| Slot | Rung | Item | Level | Crowns | Materials | Trophies | Gives |
|---|---|---|---|---|---|---|---|
| rod | 1 | Flintjaw Gaff-Rod | 5 | 80 | 6 fiber | 1 Flintjaw (level 4, shoal) | reel +10% |
| rod | 2 | Tassel-wound Rod | 11 | 200 | 14 fiber | 1 Stormtassel (level 11, current) | reel +20%, luck +3% |
| rod | 3 | Sailspear Bill Rod | 14 | 450 | 18 fiber, 6 plate | 2 Sailspear (level 12, current) | reel +30%, luck +5% |
| rod | 4 | Narwhal Tusk Rod | 24 | 900 | 24 fiber, 4 pearl | 1 Narwhal (level 23, ice) | reel +42%, luck +7% |
| rod | 5 | Drowncoil Sinew Rod | 30 | 1600 | 30 fiber, 8 pearl | 1 Drowncoil (boss, level 24) | reel +55%, luck +10% |
| rod | 6 | Kept One's Whisker | 42 | 2600 | 16 pearl, 2 glimmer | 1 The Kept One (boss, level 40) | reel +75%, luck +14% |
| hat | 1 | Ribbonscale Hat | 5 | 80 | 10 scale | 1 Ribbonscale (level 4, home deep) | hull +25 |
| hat | 2 | Hawkbill Shell Hat | 12 | 220 | 12 plate | 2 Hawkbill Elder (level 12, shelf) | hull +60, armor +4% |
| hat | 3 | Leatherback Helm | 16 | 460 | 20 plate, 10 fiber | 1 Leatherback (level 13, current), 1 Tombshell (level 10, trench) | hull +110, armor +8% |
| hat | 4 | Rootcroc Scute Hat | 24 | 920 | 30 plate, 16 fiber | 2 Rootwater Crocodile (level 23, mangrove) | hull +170, armor +12% |
| hat | 5 | Hundredth Watcher's Bowl | 30 | 1650 | 40 plate, 6 pearl | 1 The Hundredth Watcher (boss, level 26) | hull +250, armor +16% |
| hat | 6 | Pale Choir Bell | 40 | 2700 | 50 plate, 14 pearl | 1 Pale Choir (boss, level 38) | hull +360, armor +22% |
| mask | 1 | Plumethread Veil | 5 | 70 | 5 fiber | 1 Plumethread (level 5, current) | xp +5%, sight +10% |
| mask | 2 | Bowrider Mask | 10 | 200 | 10 fiber, 10 scale | 2 Bowrider (level 10, current) | xp +6%, sight +15%, quiet +10% |
| mask | 3 | Skycloak Visor | 15 | 440 | 20 fiber, 2 pearl | 1 Skycloak Manta (level 13, current) | xp +8%, sight +20%, quiet +15% |
| mask | 4 | Snow-whale Bone Mask | 24 | 900 | 6 pearl, 20 fiber | 1 Snow Whale (level 23, ice) | xp +12%, sight +30%, quiet +20% |
| mask | 5 | Deep-arm Mask | 36 | 1600 | 12 pearl, 20 salvage | 1 Deep Arm (level 40, trench) | xp +16%, sight +40%, quiet +25% |
| mask | 6 | Kun's Face | 44 | 2600 | 20 pearl, 4 glimmer | 1 Kun (legend) | xp +25%, sight +50%, quiet +30% |
| robe | 1 | Caiman-hide Coat | 6 | 90 | 6 plate | 1 Reed Caiman (level 4, mangrove) | speed +4%, damage +6% |
| robe | 2 | Corsair's Coat | 12 | 220 | 8 salvage, 6 plate | 1 Corsair Cutter (level 12, home deep) | speed +6%, damage +12% |
| robe | 3 | Hammerhead Mantle | 20 | 480 | 14 salvage, 12 plate | 1 Hammerhead (level 23, current), 1 Raider Fort (level 16, home deep) | speed +9%, damage +20% |
| robe | 4 | Gallows Greatcoat | 28 | 950 | 30 salvage, 3 pearl | 1 The Gallows Tide's bow gun | speed +12%, damage +30% |
| robe | 5 | Knotmother Silk Robe | 34 | 1700 | 36 salvage, 20 plate | 1 Knotmother (boss, level 30) | speed +16%, damage +42% |
| robe | 6 | Custodian's Mantle | 46 | 2800 | 50 salvage, 3 glimmer | 1 The Custodian (boss, level 45) | speed +20%, damage +60% |

Lower rungs are made from ordinary big animals (every adult of them is over size 140, so every one landed leaves a
trophy); the fifth and sixth from bosses, and the last mask from the Kun, the one legend asked for (a legend can be
caught once, so none is asked for twice).
