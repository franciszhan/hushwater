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

## 6. The line: a ring, a beat, and a percentage

The tug of war on stamina and tension is gone (the owner: "you cannot just have it pull the boat and that is it").
When a hook sets:

- **An animal whose level is no higher than the player's comes straight in**: the `catch` event, as before.
- **Anything stronger fights**: a higher level, any legend, any alpha, any colossal animal. The fight is a short
  rhythm game with one roll at the end. `state.reel` (never saved):

```
{ id, species, name, level, x, y,
  pull: [dx, dy],      // unit, world axes: the way it runs. Draw it; the player sails the other way
  strength,            // 6..14 units a second: how hard it leans on the boat (it never carries it far)
  against,             // 0..1 smoothed: 1 = the boat is sailing dead against pull
  chance, base,        // 0..1: the catch percentage now, and what it started at
  beats, beat,         // timed clicks needed (3..5) and the index of the next
  cue,                 // null | { at, window, open, lead }: at = state.time of the peak, window = seconds
                       // (centred on at), open = 0..1 (1 at the peak: draw the ring closing), lead = seconds shown ahead
  hits,                // ['perfect' | 'good' | 'miss', ...]
  time, limit,         // seconds so far, and when it is rolled whatever has happened
  gap, age, score, quality, under,
  stamina, tension, elapsed, seconds }   // kept for old readers: 1 - beat/beats, 1 - chance, time, expected length
```

**Difficulty** is one number, `score` = levels over the player (to 12) + 2 for an alpha + 3 for a legend (2 colossal,
1 other rare) + 1 marked + 2 for each rod rank short.

| | from score |
|---|---|
| beats | 3 + floor(score / 3), at most 5 |
| window | 0.55 - 0.045 x score seconds, never under 0.28 |
| shown ahead (`lead`) | 1.2 s easy down to 0.9 s |
| limit | 6 s a beat: 18, 24 or 30 s |
| it turns | every 4.5 s easy down to 1.6 s (event `reel` stage `turn`) |
| strength | 6 + score, at most 14 |
| starting chance | 0.6 x the hook odds - 0.04 x score, between 10% and 60% |

The hook odds are the old ones (species, strike timing, right bait, boat and rod luck, a hunting pal, -0.1 a rod rank
short), so bait, rod and companion still feed the percentage.

**The beat.** The first cue peaks 2.5 to 4 s after the hook; each later one 2.5 to 6 s after the last was answered,
1.6 to 3.5 s after a miss. `world.reel()` is the click (the same button that casts):

| the click | grade | chance |
|---|---|---|
| within 15% of the window either side of the peak | `perfect` | +18 points |
| inside the window | `good` | +9 |
| while the cue is shown but outside the window, or no click by the end of it | `miss` | -12 (the beat is spent) |
| with no cue up | `stray` | -4 (no beat spent) |

**Steering.** With `against` over 0.5 the chance climbs up to 3 points a second (more with a rod that has `reel`);
under 0.25 (across, with it, or still) it falls 2 a second.

**The end.** 0.6 s after the last beat (never before 10 s), or at `limit`, one roll against `chance` clamped to
5%..97%. Landed: the usual `catch`. Otherwise `escape` with reason `bolt`: the animal runs, dives and stays down 8 s;
a fierce one bites the hull as it goes. Sailing off the end of the line is `escape` with reason `range`.

Events: `{ type: 'reel', stage: 'start' | 'cue' | 'hit' | 'turn' | 'end', id, species, chance, beat, beats, x, y }`;
`start` adds name, level, gap, age, seconds, limit, window, pull; `cue` adds at, window, lead; `hit` adds grade;
`end` adds landed, odds, hits, seconds. `world.reelPlan(entity)` gives `{ fight, gap, score, beats, window, lead,
limit, turn, strength, seconds }`; `HushWorld.reelRules` holds the numbers.

Measured (level 14 boat, 60 fights each; *perfect* clicks on the peak and sails dead against; *average* answers 60%
of cues off-centre and takes a second to answer each turn; *passive* does nothing):

| gap | beats, window | perfect | average | passive |
|---|---|---|---|---|
| +0 (an alpha) | 3, 0.46 s | 51% to 97%, 58/60, 12 s | to 65%, 38/60, 11 s | to 5%, 1/60, 10 s |
| +3 | 4, 0.42 s | 47% to 97%, 60/60, 17 s | to 68%, 45/60, 15 s | to 5%, 5/60, 12.5 s |
| +6 | 5, 0.28 s | 35% to 97%, 60/60, 20 s | to 45%, 32/60, 18 s | to 5%, 7/60, 15 s |

A perfect player always reaches the cap, even at +6: five perfect clicks are 90 points.

- The harpoon does not follow this rule: what it holds is hauled (section 24).
- A `catch` carries `size`, `big` (an alpha, or 140 and over) and `trophy` (section 12).

## 7. Spacing: how often things come round

> **Read with sections 14 and 16.** This section records the first thinning-out. Since then ports, lairs, bosses,
> pirates, chiefs, wanderers and gauntlets are all placed by the atlas (one sea at a time), not by chunk rolls. Of what
> follows, the figures for animals, digs, islands, chests, landmarks, legends and quiet water still hold; the figures for
> shops, forts, pirates and sleepers do not. The current census is in section 14 and the pirate numbers in section 16.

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
What it does in a boss fight, its orders, tamed bosses as pals and the ten-pal roster are in section 15.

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
- kills a lair boss (`slain`): keyed by species (the eleven of section 13: `hundredth`, `knotmother`, `gravecrab`, `hearthback`, `lilyking`, `keptone`, `palewalker`, `hydra`, `spiralking`, `custodian`, `frostwing`);
- lands a chief that has been beaten down (`catch` with `chief: true`): keyed by species (section 17);
- sinks The Gallows Tide (`gallows`: it now sails only with the fleet event, section 16), a Corsair Cutter (`corsair`) or a pirate base (`fort`) (`sunk`). Wreckrunners leave nothing.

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
speed and each shot. They add to the hull's numbers and to the companion's skill. Against a boss or a chief, armour from
every source together is capped at 0.4.

A boss's level is set by where its lair lies (section 14), so the trophy rows no longer name one. Relics from boss chests
(section 13) go in the same four slots and are worn the same way (`interact('wear', id)`); a relic won with its slot
empty is put on at once.

| Slot | Rung | Item | Level | Crowns | Materials | Trophies | Gives |
|---|---|---|---|---|---|---|---|
| rod | 1 | Flintjaw Gaff-Rod | 5 | 80 | 6 fiber | 1 Flintjaw (level 4, shoal) | reel +10% |
| rod | 2 | Tassel-wound Rod | 11 | 200 | 14 fiber | 1 Stormtassel (level 11, current) | reel +20%, luck +3% |
| rod | 3 | Sailspear Bill Rod | 14 | 450 | 18 fiber, 6 plate | 2 Sailspear (level 12, current) | reel +30%, luck +5% |
| rod | 4 | Narwhal Tusk Rod | 24 | 900 | 24 fiber, 4 pearl | 1 Narwhal (level 23, ice) | reel +42%, luck +7% |
| rod | 5 | Seven-Necked Sinew Rod | 30 | 1600 | 30 fiber, 8 pearl | 1 The Seven-Necked (boss) | reel +55%, luck +10% |
| rod | 6 | Kept One's Whisker | 42 | 2600 | 16 pearl, 2 glimmer | 1 The Kept One (boss) | reel +75%, luck +14% |
| hat | 1 | Ribbonscale Hat | 5 | 80 | 10 scale | 1 Ribbonscale (level 4, home deep) | hull +25 |
| hat | 2 | Hawkbill Shell Hat | 12 | 220 | 12 plate | 2 Hawkbill Elder (level 12, shelf) | hull +60, armor +4% |
| hat | 3 | Leatherback Helm | 16 | 460 | 20 plate, 10 fiber | 1 Leatherback (level 13, current), 1 Tombshell (level 10, trench) | hull +110, armor +8% |
| hat | 4 | Rootcroc Scute Hat | 24 | 920 | 30 plate, 16 fiber | 2 Rootwater Crocodile (level 23, mangrove) | hull +170, armor +12% |
| hat | 5 | Hundredth Watcher's Bowl | 30 | 1650 | 40 plate, 6 pearl | 1 The Hundredth Watcher (boss) | hull +250, armor +16% |
| hat | 6 | Spiral King's Chamber | 40 | 2700 | 50 plate, 14 pearl | 1 The Spiral King (boss) | hull +360, armor +22% |
| mask | 1 | Plumethread Veil | 5 | 70 | 5 fiber | 1 Plumethread (level 5, current) | xp +5%, sight +10% |
| mask | 2 | Bowrider Mask | 10 | 200 | 10 fiber, 10 scale | 2 Bowrider (level 10, current) | xp +6%, sight +15%, quiet +10% |
| mask | 3 | Skycloak Visor | 15 | 440 | 20 fiber, 2 pearl | 1 Skycloak Manta (level 13, current) | xp +8%, sight +20%, quiet +15% |
| mask | 4 | Snow-whale Bone Mask | 24 | 900 | 6 pearl, 20 fiber | 1 Snow Whale (level 23, ice) | xp +12%, sight +30%, quiet +20% |
| mask | 5 | Deep-arm Mask | 36 | 1600 | 12 pearl, 20 salvage | 1 Deep Arm (level 40, trench) | xp +16%, sight +40%, quiet +25% |
| mask | 6 | Kun's Face | 44 | 2600 | 20 pearl, 4 glimmer | 1 Kun (legend) | xp +25%, sight +50%, quiet +30% |
| robe | 1 | Caiman-hide Coat | 6 | 90 | 6 plate | 1 Reed Caiman (level 4, mangrove) | speed +4%, damage +6% |
| robe | 2 | Corsair's Coat | 12 | 220 | 8 salvage, 6 plate | 1 Corsair's swivel (a Corsair Cutter sunk, pirate water) | speed +6%, damage +12% |
| robe | 3 | Hammerhead Mantle | 20 | 480 | 14 salvage, 12 plate | 1 Hammerhead (level 23, current), 1 Fort iron (a pirate base broken) | speed +9%, damage +20% |
| robe | 4 | Gallows Greatcoat | 28 | 950 | 30 salvage, 3 pearl | 1 The Gallows Tide's bow gun (the fleet event) | speed +12%, damage +30% |
| robe | 5 | Knotmother Silk Robe | 34 | 1700 | 36 salvage, 20 plate | 1 Knotmother (boss) | speed +16%, damage +42% |
| robe | 6 | Custodian's Mantle | 46 | 2800 | 50 salvage, 3 glimmer | 1 The Custodian (boss) | speed +20%, damage +60% |

Lower rungs are made from ordinary big animals (every adult of them is over size 140, so every one landed leaves a
trophy); the fifth and sixth from bosses, and the last mask from the Kun, the one legend asked for (a legend can be
caught once, so none is asked for twice).

## 13. Bosses: moves, phases, enrage, chests

Eleven bosses, each in a lair of its own kind (section 14). A boss does not use tentacles unless it has them: each has
three moves out of eight, picked to fit its body, and shows every one on the water before it lands.

| Boss | id | Lair | From ring | Moves | Health at level 20 / 30 / 40 |
|---|---|---|---|---|---|
| The Hundredth Watcher | `hundredth` | `watchers` | 1 | slam, sweep, rain | 4390 / 10990 / 16130 |
| Knotmother | `knotmother` | `bones` | 1 | slam, sweep, ring | 4670 / 11670 / 17140 |
| The Reef Baron | `gravecrab` | `reefthrone` | 1 | slam, sweep, charge (sideways) | 4390 / 10990 / 16130 |
| The Hearthback | `hearthback` | `hearthisle` | 1 | whirl, slam, ring | 4940 / 12360 / 18150 |
| The Lily King | `lilyking` | `lilycourt` | 1 | slam (a leap of 460), sweep (a narrow tongue, 430 long), ring | 4120 / 10300 / 15120 |
| The Kept One | `keptone` | `gate` | 2 | charge, ring (closing), beam | 5490 / 13730 / 20160 |
| The Pale Walker | `palewalker` | `walkerfield` | 2 | slam, sweep, rain | 4940 / 12360 / 18150 |
| The Seven-Necked | `hydra` | `hydranest` | 2 | spit, sweep, charge | 5220 / 13050 / 19150 |
| The Spiral King | `spiralking` | `spiralpit` | 2 | beam, spit, whirl (enraged, the beam turns) | 5220 / 13050 / 19150 |
| The Custodian | `custodian` | `metropolis` | 2 | beam (turning), slam, rain | 5770 / 14420 / 21170 |
| The Frostwing | `frostwing` | `frostnest` | 2 | charge, beam (turning), rain | 5490 / 13730 / 20160 |

**The moves** (`HushWorld.moves`; each boss may change the numbers, `HushWorld.bosses[id].moves`). `warn` is how long the
mark lies on the water first; `harm` is the share of a hull of the boss's own level that the blow takes, before
`BOSS_HARM`. Every mark is an entry in `state.hazards` (`shape` circle, line, ring or cone; `t`, `warn`, `live`).

| Move | Shape | Warning | Harm | What it is |
|---|---|---|---|---|
| `slam` | circle, radius 88 | 1.45 s | 0.30 | one blow where the boat is |
| `sweep` | cone, 300 long, 2 radians wide | 1.35 s | 0.28 | a swing across one side |
| `beam` | line, 640 by 58 | 1.25 s | 0.32 | a line through the boat; some turn (`sweep` 0.45 to 0.5 radians a second for 2 s) |
| `charge` | line, 96 wide, to 600 | 1.3 s | 0.34 | the body itself goes through, and ends 170 past the boat |
| `rain` | 6 circles of 48, 0.22 s apart | 1.3 s | 0.22 each | scattered where the boat is going |
| `ring` | a ring 46 thick, growing to 380 (or closing in) | 1.35 s | 0.26 | cross it, or be inside or outside it |
| `whirl` | circle of 360 that draws the hull in at 135 a second; the core of 96 hurts | 1.25 s, then 3.4 s | 0.33 | sail out, across the pull |
| `spit` | 3 circles of 66, 0.18 s apart | 1.15 s | 0.24 each | aimed shots |

**A blow** takes `harm x BOSS_HARM (1.6) x the hull of a level-matched boat (HushWorld.kitAt(level).hull) x the level rule`
(section 21): 35 to 56 parts in a hundred of an even-level hull, so two or three sink it. Armour from all sources
together is capped at 0.4 against a boss. After a blow lands nothing else can land for 0.9 s (`MERCY`).

**The fight** (`state.boss = { stage, health, part, attack, ... }`, `stage` stalk then fight; `part` 1 to 3).
- It is asleep until the boat lingers inside 300 (it stalks for 8 s; sail past 440 and it lets go) or a hook finds it.
  One six or more levels above the player does not stir for the boat at all: only a hook wakes it. Sail out of the lair
  (900, `BOSS_LEASH`) and it goes back to sleep whole.
- **Three parts**, at 66% and 33% of its health. Each change staggers it for 2 s, and a staggered boss takes half as
  much again from every shot. Part 1 uses two of its moves, singly and in one pair; part 2 brings the third move and
  pairs; part 3 chains of three.
- **Shorter warnings**: x0.85 in part 2 and x0.72 in part 3 (`WARN_K`), never under 0.55 s.
- **Enraged** under 25% health: warnings x0.9 again, blows x1.1, it moves 35% faster, rests half as long between
  chains, and a stagger lasts 1.3 s. Sent as `{type:'boss', stage:'rage'}`.
- Health is `kitAt(level).dps x seconds x 2.1` (`BOSS_TOUGH`), seconds 85 to 105 by boss: about three to four minutes
  of an even-level boat's fire with the time lost to dodging.

**Measured**, even level, a level's own hull and guns (`fair.cjs`; four fights each; bots that sail round the boss and
turn away from a mark so long after it appears). These are crude players: they do not learn a chain, and the 0.6 s one is
a player who is barely watching.

| Boss (level) | 0.3 s, no dash, no items | 0.3 s, dash, 5 tar | 0.6 s, dash, 5 tar | 0.6 s, dash, tar, 2 wards, horn |
|---|---|---|---|---|
| Hundredth Watcher (18) | 4 of 4, 181 s, no blows | 4 of 4 | 1 of 4 | 2 of 4 |
| Lily King (18) | 3 of 4, 164 s | 3 of 4 | 0 of 4 | 2 of 4 |
| Reef Baron (20) | 4 of 4, 178 s | 3 of 4 | 0 of 4 | 2 of 4 |
| Knotmother (22) | 4 of 4, 164 s | 4 of 4 | 2 of 4 | 3 of 4 |
| Hearthback (22) | 4 of 4, 177 s | 4 of 4 | 3 of 4 | 4 of 4 |
| Kept One (30) | 3 of 4, 226 s, 1.3 blows | 2 of 4 | 1 of 4 | 4 of 4 |
| Pale Walker (30) | 4 of 4, 200 s | 4 of 4 | 0 of 4 | 0 of 4 |
| Seven-Necked (32) | 4 of 4, 208 s | 4 of 4 | 0 of 4 | 1 of 4 |
| Spiral King (34) | 4 of 4, 203 s | 4 of 4 | 4 of 4 | 4 of 4 |
| Custodian (40) | 4 of 4, 234 s | 4 of 4 | 2 of 4 | 3 of 4 |
| Frostwing (40) | 4 of 4, 224 s | 4 of 4 | 3 of 4 | 4 of 4 |

A boat that sits still is sunk in two or three blows by every one of them inside half a minute; a boat that only circles
is sunk too. So: a player who reads the water wins without being touched in three to four minutes; one who is half a
second late loses most of these fights even with tar. That is the intended difficulty; the knobs are `BOSS_HARM`,
`WARN_K` and each boss's own `warn` numbers.

**Chests** (`state.spoils`, `interact('spoil', n)` then `interact('spoil', 'done')`). A dead boss leaves three chests;
one is opened. Each boss has a pool of eight (`HushWorld.spoils[id]`): three bundles (crowns or materials), relics for
the hat, mask, robe or rod slots, a gun fitting (`state.gunMods`), a hull, and one best thing. The odds of what a chest
holds: common 50%, fine 28%, rare 14%, epic 6%, **mythic 2%**. Behind a gauntlet (section 19) the mythic is twice as
likely, taken from the common ones. Something already owned pays out instead: 80 crowns and a pearl for a common one up
to 1500 crowns and 6 pearls for a mythic. A chest may also hold a few things to use (section 23). The best of each pool:
The Hundredth Face (mask), The Eye-Cloak (robe), The Reef Crown (hat), The Hearth-keeper's Robe, The Lily Crown (hat),
The Seventh Neck (rod), The Pale Stride (robe), The King's Spiral Eye (mask), The Frost Crown (hat), The Pale Barque
(hull) and The Last Engine (hull).

## 14. The atlas: seas, ports, lairs

The world is cut into **seas** about 3200 across (jittered cells, `HushWorld.atlasOf(seed)`, `world.seaAt(x, y)`,
`world.atlasNear(x, y, radius)`). Everything that is one-to-a-place is dealt per sea, from the sea's own place in the
grid, so it is the same every voyage of a seed and nothing can land on top of anything else.

- **Ring**: 0 is home water (Mosslight Water), then 1 (to 5000 from home), 2 (to 8300), 3 (to 11,600), 4 beyond.
- **One port to a sea**: the home mooring, a trader's landing on an island, or The Kettle & Shell. Never within 800 of a
  lair; ports are 1450 apart at the least and about 2400 typically.
- **Lairs**: none at home; 12% of ring-1 seas roll one (the first four are placed by hand so there is always a Hundredth
  Watcher and a Knotmother within reach, a Kept One and a Custodian further out), 47% of ring 2, about three quarters
  beyond. Lairs are at least 2600 apart, 2200 from home, 900 inside their own sea's border. The boss is chosen by the
  water the lair lies in. Its **level is the danger of the place plus 5** (never under 14): 14 to 27 in ring 1, 26 to 38
  in ring 2, 39 to 50 in ring 3, 50 beyond.
- `atlasNear` gives `{ sea, lairs, ports, chiefs, trials, crews, marks }`; a sea is `{ id, name, cx, cy, ring, level,
  theme, lair, port, pirate, crew, chief, trial, npc, notes }`. Crossing into a sea sends `{type:'sea', ...}`.

Census over four seeds (121 seas each, a square 11 by 11 round home):

| What | How many |
|---|---|
| Lairs | 38% of ring-1 seas, 46% of ring 2, 71% beyond; nearest to home 2300 to 3600 |
| Nearest other boss | never under 2600, typically 2900 |
| Ports | one a sea; a third are island landings, the rest tea houses |
| Pirate seas (section 16) | 22% of the seas of ring 2 and beyond; none in rings 0 and 1 |
| Chiefs (section 17) | 62% of seas past home |
| Wanderers (section 18) | 46% of seas past home |
| Gauntlets (section 19) | 29% of the lairs of ring 2 and beyond |
| Nearest that anything first comes into sight | island 1780, landmark 1240, hostile 1130, dig 1310, flotsam 760, animal 410 |

## 15. Pals: in a fight, orders, tamed bosses, the roster, gifts from birds

- **In a boss or chief fight** the companion darts at the enemy about every five seconds for a small share of its
  health (against a boss the share is scaled by 0.45, so a pal does 12 to 21 parts in a hundred of the work over a
  fight; a Pal Treat makes each dart half as strong again), and **takes the first blow** meant for the boat, then hangs
  back ten seconds. Events `assist`, `guard`.
- **Orders** (`state.order`, `interact('order', name | 'next')`, saved; `HushWorld.orders`):

| Order | What it does |
|---|---|
| `follow` | keeps station; darts about every five seconds; takes the first blow of a fight |
| `hunt` | ranges out to the nearest animal that is up: +12% that a hook or harpoon holds; darts a third more often; in the way of a blow only two times in five |
| `guard` | stays tight to the hull; takes two blows a fight; darts far less often |
| `stay` | holds where it is; neither darts nor guards; comes after the boat by itself at 700 |

- **Taming a boss** (`interact('tame')` with the chests up, once per kill, `tame` event): the chance is 8% at the boss's
  own level, 3 points more for each level the player is above it, between 3% and 60%. A tamed boss is a **pet**
  (`state.pets`, companion id `'pet:<id>'`), small, with a fighting style (Brawler, Warden, Trickster, Hunter), a
  nature (Bold, Shy, Greedy, Loyal, Moody, Playful, Proud, Sleepy) and two traits out of twelve, all rolled
  (`HushWorld.petOf`, `petSkill`, `petStyles`, `petNatures`, `petTraits`).
- **The roster**: ten pals in all, befriended animals and pets together (`PAL_SLOTS`); an eleventh is refused with
  `notice { full: true, slots: 10 }` and no taming try is spent. `interact('release', id)` lets one go.
  `interact('companion', 'next' | 'prev')` steps through none, the friends, the pets.
- **Gifts from birds** (`interact('gift', 'x,y')`, called by the renderer when a carrying flock lets go): at most one
  a minute, within 600 of the boat; it comes down as flotsam worth four or five barrels (25 to 60 crowns, more further
  out, a few baits, glimmer one time in five, a curio six times in a hundred).

## 16. Pirates: a crew to a sea, a base, a patrol

Pirates were everywhere and all alike. Now they are a quarter as many, they live only in pirate seas, and each sea's
pirates are one crew with a name, colours and a home.

| | Before stage two | Now |
|---|---|---|
| Hostiles per 100 chunks past ring 1 | 10.6 (raider groups 7.3, cutters 2.0 to 2.9, flagships 0.4 to 0.7, forts 0.9 to 1.3) | **2.5** (216 ships and 97 bases over 451 seas) |
| Where | pirate patches, plus stray raiders everywhere | only in pirate seas: 22% of the seas of ring 2 and beyond, never in rings 0 and 1 |
| A flagship | part of the furniture past 3000 | only the fleet event |

- **The crew** (`sea.crew`, `world.crewOf(seaId)`, every pirate's `entity.crewLook`; `entity.crew` is its id):
  `{ id, sea, name, short, captain, flagship, colors: [main, trim, sail], emblem, pattern, base: {x, y}, baseName, raiders }`.
  27 first words and 14 last ("The Saltwidow Reavers", "Brass Gull Company"); the first word and the main colour go by
  the sea's place in a three-by-three tile, so seas that touch never share either. Nine main colours, none of them the
  player's red; ten emblems (skull, gull, anchor, eel, sun, hand, crab, key, eye, thorn); six flag patterns (plain,
  stripes, halves, quarter, border, chevron).
- **The base**: a fort on a rock of its own at `crew.base`, in the shallows if the sea has any that will do, 800 clear
  of the port and the lair. Named for the crew ("Saltwidow Roost"); two levels over an ordinary fort and three times as
  stout (level 31: 1767 health, 36 s of a level-30 boat's fire).
- **The patrol**: one Corsair Cutter (its captain's: "Captain Morrow of the Saltwidow Reavers") and one or two raiders.
  Its round runs between its station and the base. One patrol in three has a marked ship (section 20).
- **Falling back**: a pirate under 40% health that has been shot at makes for the base (a cutter still firing).
- **Breaking the base** ends the crew for the voyage: what is left runs and is gone once out of sight, nothing of
  theirs is dealt again, no fleet forms there. It pays 300 + 25 a level in crowns, 6 salvage, 4 plates, the fort's own
  loot and trophy, experience, and **the crew's flag** (`state.flags`, saved).
- Events: `crew { stage: 'sight' | 'base' | 'broken', id, name, crew, ... }`: the first time a ship of theirs turns on
  the boat, the first time the base is within 760, and when it falls.
- **Levels**: a pirate is as strong as its water. Raider 2 under the danger of the place, cutter 1 over, fort 2 over
  (a base 4 over), flagship 5 over. Health is so many seconds of a level-matched boat's fire (raider 1.6, cutter 6,
  fort 9, flagship 14); a shell is 5 to 9 parts in a hundred of a level-matched hull, a ram 8.
- **Level honesty**: a ship five or more levels under the player turns and runs and is not fired on by the automatic
  gun (shoot it by hand and it fights); one six or more over minds its own business until it is shot at.
- **The fleet** is a chance event (section 8 rules; only in pirate water, player level 15 and over): The Gallows Tide
  (named for the crew: "The Ninth Wave, Commodore Garrow's flagship"), a cutter and three raiders form up out of sight
  ahead, announced by `fleet { x, y, ships, crew, name }`. Sinking the last pays 200 + 20 a level in crowns and 3 pearls
  on top of the wrecks.

## 17. Chiefs

Every sea past home may have a chief (seven in ten of ring 1, more beyond; a sea with a gauntlet has its three instead):
a named alpha of an ordinary species of that water, 1.7 times the size, **3 levels over its water**, well clear of the
port, the lair and the patrol.

- It turns on a boat that lingers inside 250 for a second and a half (if it is up), on a hook or harpoon, or on a shot.
  Five or more levels under the player it starts nothing; six or more over, neither.
- Roused, it fights like a small boss with two or three moves by the body it has (`HushWorld.chiefStyles`):

| Style | Bodies | Moves |
|---|---|---|
| `biter` | fish, sharks, crocodiles | charge, sweep |
| `leaper` | frogs, newts | slam (a leap), sweep (a tongue) |
| `glider` | rays | charge, rain |
| `drifter` | jellies | rain, ring |
| `shell` | turtles, clams, nautiluses | slam, ring, whirl |
| `claw` | crabs, shrimps | sweep, charge (sideways) |
| `coil` | eels | charge, ring (closing) |
| `breacher` | whales, seals | slam, ring |
| `inker` | squid, octopus | spit, whirl |

- Health is 30 seconds of a level-matched boat's fire (level 10: 315, 20: 785, 30: 1960, 40: 2880). Its blows are
  those of a boss at x0.9 instead of x1.6. `state.foe = { id, name, species, level, hp, maxHp, threat, attack, ... }`
  while it fights; it lets go and heals if the boat goes 760 from where it was found.
- **Beaten down**, it floats for 90 seconds: one hook or harpoon lands it (`catch` with `chief: true`) for a trophy,
  40 + 12 a level in crowns and three times its parts. Left lying, or left 900 behind, it is gone for the voyage.
- Events: `chief { stage: 'wake' | 'down', id, name, species, level, ... }`.
- **Measured** (nine styles, levels 22 to 42, even level): the 0.3 s player beats every one in 26 to 31 s taking no
  blow or one (7 to 25% of the hull); the 0.6 s player with dash and tar does the same; a boat that sits still is sunk
  in 15 to 26 s by four to six blows of 17 to 34%. Chiefs are the step between ordinary water and a lair.

## 18. Wanderers

Half the seas past home have one friendly craft (`entity.npc`, a `vessel`, never a port, cannot be shot or hooked).
Alongside it (inside 190) `state.hail = { id, npc, name, text, cost, gives, can }` appears; `interact('hail')` accepts,
`interact('hail', 'no')` declines (it does not ask again until the boat has gone and come back). Event `npc`.

| Kind (`npc`) | Species id | The offer |
|---|---|---|
| `angler` | `rivalangler` | a wager: first to three catches in ninety seconds, stake 20 crowns + 20 a level band, paid double (`state.wager`, event `wager { mine, theirs, need, left }`) |
| `mapmaker` | `mapmaker` | for crowns, marks the nearest lairs, gauntlets and chiefs within 4600 on the chart (`state.marks`, up to 12, saved) |
| `ferryman` | `ferryman` | asks for one fish of a named species from the hold; gives a blessing for four minutes: Calm Water (blows 15% lighter), Full Creel (+10% to every hook), Fair Wind (+12% speed) or Clear Eye (+25% experience) (`state.blessing`) |
| `tinker` | `tinker` | sells bait; or, for crowns and plates, turns one gun fitting from a boss chest into another |
| `castaway` | `castaway` | a passenger: carried to any port for crowns and a pearl (`state.passenger`, saved) |

## 19. Gauntlets

Three lairs in ten of ring 2 and beyond are shut behind a **trial road**: a landmark of kind `gauntlet`
(`{ id, kind, x, y, angle, name, stages: [{ x, y, radius, chief, name, level, cleared }], final, finalId, lair: {x, y}, cleared }`),
three stages 700 apart leading to the lair from the home side, clear of every port and every other lair.

- Each stage is held by a chief of 4, 3 and 2 levels under the boss. A gauntlet chief turns on any boat, whatever its
  level. Stage 2 will not wake (to a boat, a gun or a hook) while stage 1 stands, nor stage 3 while stage 2 does, and
  **the boss is `sealed`** until all three are down: lingering over it does nothing and a hook will not wake it.
- A stage is cleared when its chief is beaten down (not when it is landed), and stays cleared across saves. Leaving in
  the middle of a stage heals that stage's chief only.
- `state.trial = { id, name, stage, of: 3, cleared, done }` while the boat is on the road; event
  `trial { id, name, stage, of, done }` at each stage.
- The reward: clearing the road pays experience (doubled the first time), and the boss's chests have **twice the odds
  of its best thing** (4% for the mythic, `TRIAL_TOP`).
- Measured (seed 3, The Cormorant Ladder, a dodging player at the boss's level 27): the three stages (levels 23, 24,
  25) fall in 11, 18 and 18 s.

## 20. Named variants

Six marks an ordinary animal or pirate may carry (`entity.mark`, `HushWorld.marks`, the name goes in front of its
own). A marked one is a level or two over its kind, hits a third harder, pays double experience and its mark's own drop.
One patrol in three has a marked ship; every eight to twelve minutes one ordinary animal ahead of the boat is marked
(event `variant`), never inside 1200 of home or before level 3.

| Mark | What it does | Drop |
|---|---|---|
| Barnacled | armoured at the bow: only a shot from abeam or astern tells; a hook from ahead mostly slips | 3 plates |
| Stormfed | lightning falls where the boat will be 1.1 s on (7% of a hull); turn and it misses | 2 pearls |
| Brooding | strike it and young spill out (two small raiders, or three young animals) | 4 fiber |
| Lanternlit (animals only) | it dives and comes back glowing; only while it glows can it be hooked | 1 glimmer |
| Tidebound | the sea inside 340 leans toward it and takes the boat along | 3 salvage |
| Gilded | it runs; stopped inside thirty seconds it pays 150 + 12 a level in crowns | crowns |

## 21. Levels: the curve, the level rule, and tiers of difficulty

**The curve.** Fifty levels, five ranks (`HushWorld.rankOf(level)`), experience `14 n^2 + 0.6 n^3` for level n + 1.
"Hull" and "gun" are what the world reckons a boat of that level has (`HushWorld.kitAt`), and everything hostile is
sized against them.

| Level | Rank | Experience to reach it | Hull | Gun, a second | Speed | Gun tier |
|---|---|---|---|---|---|---|
| 1 | Reed Hand | 0 | 100 | 1.4 | 146 | 1 |
| 5 | Reed Hand | 262 | 151 | 3.1 | 224 | 2 |
| 10 | Reed Hand | 1571 | 231 | 10.6 | 264 | 3 |
| 15 | Lamplighter | 4390 | 336 | 22.6 | 295 | 4 |
| 20 | Lamplighter | 9169 | 424 | 26.2 | 301 | 5 |
| 25 | Tide Reader | 16,358 | 411 | 35.9 | 337 | 5 |
| 30 | Tide Reader | 26,407 | 506 | 65.4 | 379 | 6 |
| 35 | Deep Warden | 39,766 | 691 | 115.3 | 352 | 7 |
| 40 | Deep Warden | 56,885 | 681 | 96.0 | 392 | 7 |
| 45 | Keeper of the Hush | 78,214 | 701 | 150.2 | 389 | 8 |
| 50 | Keeper of the Hush | 104,203 | 731 | 179.2 | 452 | 8 |

**The level rule** (`HushWorld.levelEdge(foe, me)`): for each level a foe is above the player its blows are 6% heavier
and the player's shots (and irons) 4% lighter; the other way for one below. Blows between x0.5 and x2.5, shots between
x0.4 and x1.4. Ten levels over: blows x1.6, shots x0.6.

**Threat colour** (`HushWorld.threatOf`, `entity.threat` on every hostile, boss, chief and marked thing): `grey` five or
more under the player (it runs, starts nothing, and pays a fifth of the experience), `even`, `amber` three to five over,
`red` six or more over (it leaves the boat alone until touched).

**Experience.** A catch: `(4 + 3 x rod rank needed) x (1 + 8% a level)`, less 7% each time the same species is landed
again down to 35% at the tenth (twelve reef fry in a row at level 1 pay 28, 8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 3), a fifth
for anything five levels under. The first of each kind of foe pays double.

| Level of the thing | Raider | Cutter | Flagship | Chief (beaten + landed) | Boss | Next level needs |
|---|---|---|---|---|---|---|
| 10 | 27 | 90 | 270 | 130 + 60 | 360 | 429 |
| 20 | 39 | 130 | 390 | 200 + 90 | 520 | 1231 |
| 30 | 51 | 170 | 510 | 270 + 120 | 680 | 2393 |
| 40 | 63 | 210 | 630 | 340 + 150 | 840 | 3915 |

**Tiers of difficulty**, by where the boat is:

| Tier | Where | Level against the water | What it takes | What it gives |
|---|---|---|---|---|
| Home water | inside 1500 of the mooring (ring 0) | 1 to 3; nothing hostile at all | nothing: nets, the rod, the first hulls | scales, the first levels |
| Open water | rings 1 and beyond, outside pirate seas | the danger of the place: 17 at 4000, one more every 250 | fish above the boat's level fight on the line; heavy ones on the harpoon | materials, trophies from the big ones |
| Chiefs | one to most seas past home | water + 3 | 30 s of fire and two or three kinds of mark to read; blows of 17 to 34% of the hull | a trophy, 40 + 12 a level crowns, three times its parts |
| Pirates | pirate seas only (ring 2 and beyond) | raider -2, cutter +1, base +4, fleet flagship +5 | a patrol of two or three; the base is 36 s of fire under two guns; the fleet is five ships at once | salvage, crowns, the corsair, fort and gallows trophies, the crew's flag |
| Gauntlet | before three lairs in ten, ring 2 and beyond | three chiefs at boss -4, -3, -2 | three chief fights in a row, in order | the sealed boss, with twice the odds of its best drop |
| Lair bosses | 12% of ring-1 seas, half to three quarters beyond | water + 5 (14 to 27, 26 to 38, 39 to 50) | three to four minutes; blows of 35 to 56% of the hull; shorter warnings each part; enrage at 25% | three chests (2% mythic), a trophy, one try at taming it |

## 22. The sprint (it replaces the dash)

Holding Shift, the Lamplighter paddles fast on a bar of breath. `world.sprint(true | false)` (key down, key up) or
`interact('sprint', 'on' | 'off')`; `state.sprint = { on, want, energy, max, spent, rest }` (never saved: a loaded game
starts with a full bar).

- **While it is on** (`want` and a hand on the helm): the boat's speed x1.6, and the bar loses 22 a second.
- **Letting go**: nothing comes back for 1 s (`rest`), then 14 a second.
- **Run dry**, he is winded (`spent`, event `winded`): no sprint until the bar is back over 30%, and it comes back at
  60% of the rate (8.4 a second). Shift still held, he is off again the moment his wind is back.
- **The bar** is 100, +10 for each keel fitted, +5 for every ten levels (100 at level 1, 130 at level 20 with two
  keels, 150 at level 45 with three).
- **Refused or ended** while sinking or wrecked, with the chests up, with a fish fighting on the line, winded, or with
  no hand on the helm. Events: `sprint { on, x, y, energy, max }` at each start and stop, `winded { x, y, max, back }`.
- It only moves the boat: a mark that lands on it still lands. Against the pull of a hauled animal it is a yank
  (section 24). Into a hostile hull it costs more (section 25).
- `world.dash()` / `interact('dash')` still work: a sprint of 0.6 s along the helm (or the bow, if the helm is idle),
  for 13 breath. The `dash` event is gone; `state.dash` is kept (`t` is what is left of such a tap; `cool` is always 0).

Measured:

| Level, keels | Bar | Plain speed | Sprinting | A full bar lasts | Winded for | Full again after an ordinary sprint |
|---|---|---|---|---|---|---|
| 1, none | 100 | 146 | 233 | 4.5 s | 4.6 s | 8.1 s |
| 20, two | 130 | 265 | 424 | 5.9 s | 5.6 s | 10.3 s |
| 45, three | 150 | 346 | 553 | 6.8 s | 6.4 s | 11.7 s |

## 23. Things to use, and the quick wheel

Ten things to use and the three baits (`HushWorld.items`); `state.items` holds the counts (saved), `state.buffs` what
is running (`{ id, t, max }`, saved), `state.quick` the eight slots of the wheel (ids or null, saved; `interact('quick',
'slot=id')`). `interact('use', id)` uses one (one second between uses, `state.use.cool`); `interact('brew', id)` makes
one at a port from its recipe once the level is reached.

| Item | From level | Recipe | Carry | What it does |
|---|---|---|---|---|
| Hull Tar (`tar`) | 1 | 2 fiber, 2 scale | 5 | mends 35% of the hull over six seconds |
| Kettle Tea (`tea`) | 2 | 2 fiber | 5 | +20% speed for 45 s |
| Ginger Fizz (`tonic`) | 2 | 1 fiber, 1 scale | 5 | half the breath bar back at once (and his wind, if he was winded); for 40 s sprinting costs half and breath returns twice as fast |
| Bait Oil (`baitoil`) | 3 | 3 scale | 5 | +15% that a hook holds for 90 s |
| Chum (`chum`) | 4 | 4 scale | 5 | brings the fish within 460 up and in for 25 s (they stop minding the boat) |
| Gunner's Powder (`powder`) | 5 | 2 plate, 1 salvage | 5 | +25% shot damage for 40 s |
| Lamp Oil (`lampoil`) | 6 | 1 fiber, 1 pearl | 5 | shows what is down within 520 for 30 s (13 of 13 animals up against 6 of 13) |
| Pal Treat (`treat`) | 7 | 2 scale, 1 pearl | 5 | the pal's skill is half as strong again for a minute |
| Ward Charm (`ward`) | 8 | 2 pearl, 1 plate | 3 | halves the next blow within a minute (the `damage` event says `warded`) |
| Storm Horn (`horn`) | 12 | 3 salvage, 2 pearl | 3 | staggers a chief or boss within 700 for 2.5 s and clears its marks; 45 s between blasts |

A new game starts with two tar and one Ginger Fizz (an old save with two tar). Things turn up loose: in a barrel 12 times in a hundred, a crate 31,
a bottle 12, a chest 58; in island chests, digs, boss chests and from wanderers (the events carry `item` or `items`).
A wreck ends every running buff.

## 24. The harpoon haul

The harpoon no longer lands a big animal by the throw, and its hit roll is gone. The iron holds and the animal runs
with the boat in tow: `state.haul` (never saved).

- **What is held**: every heavy animal (turtles, anything of size 140 and over), every legend, and anything of size 70
  and over whose level is above the player's. A small animal at or under the player's level is still refused ("Too small
  for a harpoon"), and a chief keeps its own rule (section 17).
- `state.haul = { id, species, name, level, gap, hp, maxHp, pull: [x, y], rope, speed, t, hits, crits, rage, open, phase,
  dive, wind, against, cool, length, x, y }`.
- **It runs in phases** (`haul { stage }` at each change): `surge` 1.2 to 2.2 s at its full drag; `tire` 1.2 to 1.8 s
  (longer as it is worn) at 30% drag, **the first 0.55 s of which is the opening** (`open`); then it turns 40 to 110
  degrees and surges again, or one time in four dives first (`dive`, 1.2 to 2 s, 65% drag: **irons miss**). The pull
  swings round at 2.4 radians a second, and the animal swims to its place at the end of a rope of up to 230.
- **Drag**: `60 + 0.18 x size + 4 a level over`, between 60 and 140 units a second, times 55 to 100% by how fresh it is,
  **less 60% while the boat sails squarely against it**. The boat's own speed is x0.75 while hauling.
- **Irons** (`world.strike()`, `interact('strike')`, or the harpoon again; one every 0.45 s; event
  `strike { kind: 'iron', x, y, damage, hp, crit, against, miss }`): `(8 + 2 x level) x (1 + 5% a gun tier past the
  first) x shot-damage bonuses x the level rule`. **Double while the boat pulls against it; double again in the
  opening** (a crit).
- **Its health**: one level-matched plain iron times `30 + size / 8` irons (36 to 80), x1.5 for a legend, x1.15 for
  another rare one, x1.3 for an alpha, x0.6 for a young one, +25% for each rod rank short.
- **The rope** (0 to 1, a second): pulling against a surge +0.26, against a dive +0.16, against it tired +0.07 (each +4%
  a level over); sailing with it -0.30; idle or across -0.06. At 1 it parts (`haulEnd { won: false, reason: 'parted' }`)
  and a fierce animal hits the hull on its way out (4% of a level's hull for each point of ferocity). Always pulling
  against it parts the rope in about five seconds: ride the surge, pull when it tires.
- **Wearing it**: pulling against it drains its wind (faster against a surge), which slows its drag and lengthens its
  tired stretches.
- **Sprinting against the pull** during a surge or a dive is a yank: it stops dead for a second (`stun`), loses wind,
  the rope takes 0.06, and it costs 25 breath on top of the sprint. Shift held through a whole fight yanks every surge
  and dive until the bar is dry (about one round of it on a bar of 100).
- **Fierce animals** (ferocity 1 to 4) work themselves up: rage rises `0.04 + 0.02 x ferocity` a second and 0.02 an
  iron; at 1 it stops, turns, and 1.1 s later rams down a line marked on the water (`state.hazards`, `blow: 'haul'`)
  for `10 + 3 x ferocity` parts in a hundred of a level's hull, then is spent.
- **Killed**, it is landed as any catch (`haulEnd { won: true }`, then `catch` with material, experience, trophy).
  `interact('cut')` cuts the rope. While hauling the tool cannot be changed, the rod and net are refused, the winch does
  not work and the boat cannot dock.

Measured (six fights each; "plain" only throws irons, "rhythm" rides the surge, pulls against it when it tires and
sidesteps a ram):

| Animal | Player | Health | Plain | Rhythm |
|---|---|---|---|---|
| Green Drifter, level 3 | 8 | 637 | 8 s, 18 irons | 6 s, 12 irons |
| Hawkbill Elder, level 12 | 14 | 2409 | 24 s, 51 irons, towed 820 | 14 s, 29 irons |
| Leatherback, level 13 | 16 | 3159 | 28 s | 17 s |
| Narwhal, level 23 | 24 | 5794 | 37 s, 80 irons, towed 1300 | 22 s, 44 irons |
| Hammerhead, level 23 (fierce 3) | 24 | 5049 | 31 s, rammed 3 times | 20 s, not rammed |
| Sleeper Shark, level 38 (fierce 3) | 38 | 10,046 | 40 s, rammed 4 times | 23 s |
| Hawkbill Elder, level 18 | 12 (six under) | 3462 | 59 s, 126 irons | 34 s |
| Kun (legend), level 14 | 20 | 4968 | 31 s | 19 s |

## 25. Solid things

The boat is a circle of 12. After everything has moved each step (`settleSolids`), in this order:

1. **Craft** (hostile ships, the trader, wanderers) are put out of each other: circles of 0.3 of their size, the lighter
   giving more of the way. Then out of scenery, then out of islands. A fort does not move: its island is the solid thing.
2. **The boat off craft.** A ship is a capsule along its heading: 0.17 of its size to a side (never under 11), half its
   size from middle to bow. The trader is a circle of 0.3 of its size (63). The boat is moved out, loses the way it had
   into the hull and keeps the way it had along it, so it slides.
3. **The boat off big animals that are up** (size 110 or more and `shown` over 0.5; an awake boss counts as a circle of
   0.2 of its size): eased off at 40 a second plus three times the overlap, never thrown. Not for one that is down,
   buried, asleep, a beaten chief waiting to be landed, or the animal on the line or the iron. No damage: what a fierce
   animal does to the hull is still its own rule.
4. **The boat out of scenery** (`world.setSolids(key, list)`: the renderer's circles `{ x, y, r }` for one piece of
   scenery under a key of its own; null or an empty list takes the key away; never saved).
   `world.solidAt(x, y, r)` returns the one a circle is furthest into (`{ x, y, r, key }`) or null.
5. **Islands last.** If rock (an island or scenery) had to put the boat back, whatever is still into the boat is moved
   off it instead, so nothing is ever pressed into rock by something else. Up to three rounds a step.

`bump { x, y, with, speed, damage, id, species, key }`: `with` is `ship`, `trader`, `craft`, `animal`, `solid` or
`island`; `speed` is the closing speed. Only above 25, and at most once in 0.6 s for one thing.

**What it costs.** Only a hostile hull, and only the boat's own way into it: over 150, 3% of the hull at 150 and in
proportion above, never more than 7% (`damage` event, kind `bump`). Being run down is still the raider's own ram.
Friendly craft, animals, scenery and islands never cost anything. Measured at level 20 (hull 306): full sail into a
cutter at 264 costs 16 (5.2%); at a sprint, 21 (6.9%).

**Ships steer round rock** (`roundRock`): one with an island or a piece of scenery in its way, nearer than where it
is going, lays off to pass it on the side its course already leans. Measured: a raider with a 220 island between it
and the boat came round in 4.8 s (2.4 s in a straight line) and was never nearer the rock than 79.

Shots still ignore islands, ships and scenery. Animals do not steer round any of it.

## 26. The gaze, the graveyard of ships, and the worm

**The gaze.** Before a great boss shows itself (`state.boss.stage === 'stalk'`), and while the worm stirs, an eye
opens under the boat: `state.gaze = { id, x, y, size, open, look: [dx, dy], closing }`. It starts under the keel,
opens in 3 s, follows the boat at 0.8 a second (it trails a boat under way by about 200), and its pupil (`look`,
length at most 1) turns toward the boat. Size is 1.4 times the boss's, kept between 300 and 600; the worm's is 600.
When the boss wakes or lets go it shuts in 0.7 s and is null again. Events `gaze { open: true | false }`. Not saved.

**The graveyard.** A landmark of kind `graveyard`, radius 900, with sixteen wrecks. The first lies exactly 2600 from
the mooring (the direction depends on the seed); the rest are dealt one to 22% of 4200-squares and never nearer than
4000: about two a seed within 16,000 of home (measured over six seeds: 19 in all). None stands on a lair, a port
or a pirate base, and no chance island or landmark is dealt inside one. `world.graveyards(x, y, radius)` lists them.

**The worm** (`state.worm`, present while a graveyard is within 1600; never saved except that it is dead):

| stage | what happens |
|---|---|
| sleep | nothing. 2.5 s after the boat is inside the field it stirs |
| stir | a hump of its back comes up every 6 to 9 s, ahead of the boat's course and to alternate sides, rising over 3 s; at most 7 are up and the oldest sinks (3.5 s). A hump more than 55% up is rock (a circle of 0.8 of its radius, 60 to 120). Running into one brings the next within 1.5 s |
| rise | when the fifth hump has fully risen, or a cast or a shot lands on any hump: the head comes up 280 ahead of the boat over 2.5 s |
| fight | an ordinary boss fight (`state.boss`, three phases, enrage, stagger). The head is an entity of species `abyssworm` with the worm's id |
| gone | killed: 1500 + 50 a level in crowns on top of a boss's pearls, plates and trophy. It stays dead in a saved game |

Leaving the field at any stage sinks all of it and it sleeps again at full health. It is four levels over the
water's boss level (never under 24) and has 130 seconds of a level's guns times 2.1 in health (9810 at level 24).
Its length, 2400, is only a number for the renderer: it is never seen whole. Its three moves are the usual marks with a
name in `as`: `arch` (a line 780 by 96: the back comes down across the boat), `maw` (a cone of 430 and 1.1 radians: the
lunge), `slam` (a ring out to 430: a hump brought down). Dread is 0.45 plus 0.09 a hump while it stirs, 0.95 as it rises.

Measured (seed 5, a level-30 boat on a slow circle): it stirred 2.6 s after the boat came in, five humps took 33 s, and a
dodging bot six levels over it killed it in 123 s without being hit. It has not been fought at even level.

## 27. Recruits

Up to three craft or animals sail with the boat until it is wrecked (`state.allies`, saved), apart from the one
companion. Each is won by one errand (`state.errand`, one at a time, 300 s to do it).

| who | errand | joins as | what it does |
|---|---|---|---|
| rival angler | hunt: land two of a named local fish | Gun | fires on the nearest enemy within 340 every 2.4 s, half a second of a level's guns a shot |
| mapmaker | escort: lead it 900 to 1200 to a sounding (it follows at up to 150 a second while within 520) | Scout | sails 240 ahead of the bow; every 90 s pins the nearest unmarked lair, gauntlet, chief or dig within 4600 |
| shrine ferryman | fetch: a lamp bottle adrift 620 to 900 off, and back | Mender | the hull mends 0.4% a second; the other allies 1% a second |
| tinker | fetch: a crate adrift, and back | Carrier | every stack of things to use holds two more; it brings in whatever is adrift within 320 of the boat |
| an animal in a net | rescue: hold alongside, under 70 speed, for 4 s | Ram | charges an enemy within 420 and strikes for 1.4 s of guns every 4.5 s; takes blows half again as hard |

An animal in a net is found now and then: the first after 240 s, then every 7 to 12 minutes, only 900 or more from
the mooring with no fight on; a placid animal of size 70 to 260 between 260 and 800 from the boat. Castaways give no
errand. A wanderer that has been refused asks again once the boat has been 420 away.

Health is a share of a boat's hull at the level the ally joined at: 0.5 angler, 0.35 mapmaker, 0.45 ferryman, 0.7
tinker, 0.9 animal. Within 240 of a pirate or a fighting chief an ally is hit every 2.5 to 4.5 s for 9% of its health
(times 0.4 to 2.5 by level difference). A boss hurts it only with its marks: 30% of the share the boat would lose,
at most once in 6 s, and it sees three marks in four coming and gets out from under them. Ten seconds out of danger it
mends 0.6% a second, in port 20% a second. A wreck loses all of them.

Measured: at level 20 beside an even boss for 90 s the angler fired 38 times for 13 each (11% of the boss's health),
was hit twice for 18% and lived; a barge keeps within 134 of a boat at full sail; at level 22 a ram strikes for 32 and a
shot for 11 where a raider has 36 health and a cutter 216.

## 28. Wreckage, things adrift, and what a find says

**Wreckage.** A ship that is sunk pays nothing at once except experience. Its purse, stores, a marked ship's own
drop, its trophy, and for a base the crew's hoard (300 + 25 a level, 6 salvage, 4 plates) and flag go into the water
as pieces (`state.flotsam` entries with `wreck: true`, `from`, `crew`, `loot`, `label`, `left`): a raider 2 to 3,
a cutter 4 to 5, a flagship 7 to 9 with a chest, a base 5 to 6 with a chest. They lie 60 to 140 from where it sank,
drift off at 3 to 9 a second, slowing (50 to 150 in all), and go under after 90 s. The purse is split over all the pieces; a trophy, a flag and
anything to use (15% raider, 35% cutter, always in a chest) are in the chest, or the first piece. A trophy or a flag
in a piece nobody came for is kept for the boat; the rest is lost.

**Things adrift** are now dealt 380 to 560 from the boat (ahead of it when it is under way), one every 15 to 30 s
until three are about in quiet water or four elsewhere; one left more than 750 behind is forgotten. (They used to be
dealt 760 to 1080 away, one in quiet water.)

**Every find says what it was**: `pickup`, `treasure` (a chest on a shore), `excavate` (a dig) and `spoil` (a boss's
chest) carry `loot: [{ id, n, kind, name }]` (kind: crowns, material, item, curio, trophy, flag, spoil) and a `label`
of at most 24 characters ("+40 crowns, 2 plate").

Measured from a new save, sailing near home (within 1400 of the mooring), four seeds, 20 minutes each:

| player | things adrift seen within 350, per 10 min | picked up, per 10 min | longest wait for a sight of one | crowns after 20 min |
|---|---|---|---|---|
| before: sails on, takes only what the hull runs over | 15.4 | 2.4 | 257 s | 113 |
| before: turns for what is within 350 | 22.9 | 22.4 | 182 s | 613 |
| now: sails on | 17.5 | 1.5 | 145 s | 86 |
| now: turns for what is within 350 | 13.5 | 13.1 | 183 s | 372 |
| now: fishes (sits still 45 s in every 60, turns for what it sees) | 8.0 | 7.9 | 244 s | 181 |

So something adrift comes into sight every 35 to 75 seconds, for a boat that sits as much as for one that sails; the
long waits are beside the mooring (nothing is dealt within 320 of it) and among islands. Before, a boat that never
stopped ran through a stream of them and a boat that sat saw none (they were dealt 760 or more away); the "before"
figures above were only measured for a boat that never stops. Island chests are rare near home (0.1 to 0.6 opened in
ten minutes) and that was not changed; a dig comes within 350 about three times in ten minutes. Bird parcels are sent
by the renderer and were not counted.

## 29. Eighteen more bosses

Twenty-nine bosses now sleep in lairs, and the worm (section 26) makes thirty. The eighteen new ones follow every rule
of section 13 (dread, stalk, fight; three phases; rage; three chests; one taming roll) and are dealt by the atlas like
the first eleven: one lair to a sea, in water the boss fits, never the same as a neighbour if it can be helped.
Each has its own name, moves and warning times. `state.boss` carries `species`, `name` and `weather`.

| id | name | level | health at it | water | lair kind | ring | moves and warning (s) |
|---|---|---|---|---|---|---|---|
| `kunwhale` | Kun, the Sea That Swims | 44 | 22180 | current | bones | 2 | charge 1.6, ring 1.5, slam 1.7, whirl 1.4 |
| `taotiemaw` | The Hungering Face | 38 | 21040 | canyon | spiralpit | 2 | whirl 1.2, sweep 1.2, spit 1.1 |
| `lanternwidow` | The Lantern Widow | 40 | 20160 | trench | hydranest | 2 | beam 1.2 (sweeping), spit 1.0, charge 1.15 |
| `bellmother` | The Drowned Bell | 24 | 6410 | kelp, current | bones | 1 | ring 1.55, rain 1.35, slam 1.5 |
| `thousandeyes` | The Shoal With One Mind | 22 | 3830 | reef, shoal | reefthrone | 1 | charge 1.25, rain 1.2, whirl 1.3 |
| `stormroc` | Peng of the Squall | 42 | 21170 | current, shelf, shoal | walkerfield | 2 | charge 1.2, rain 1.05, beam 1.15, ring 1.3; `weather: storm` |
| `boneferry` | The Bone Ferry | 36 | 24210 | trench, current | bones | 2 | beam 1.4, rain 1.4, charge 1.5 |
| `inkempress` | The Ink Empress | 34 | 16710 | kelp, current | hydranest | 2 | spit 1.1, sweep 1.3, ring 1.3, whirl 1.25 |
| `mirrorkoi` | The Mirror Koi | 30 | 12360 | marsh, shelf | lilycourt | 2 | charge 1.1, beam 1.05, ring 1.4 (closing) |
| `reefcolossus` | The Walking Reef | 24 | 6790 | reef | reefthrone | 1 | slam 1.65, sweep 1.5, rain 1.45 |
| `rimefang` | Rimefang | 40 | 19150 | ice | frostnest | 2 | charge 1.15, sweep 1.2, rain 1.25 |
| `xuanwu` | Xuanwu of the Vents | 42 | 22180 | volcano | hearthisle | 2 | slam 1.55, beam 1.35 (sweeping), ring 1.5, rain 1.3 |
| `drownedking` | The Drowned King | 44 | 22180 | trench | watchers | 2 | slam 1.4, sweep 1.3, beam 1.3, rain 1.3 |
| `teethchoir` | The Choir of Teeth | 38 | 21040 | trench | hydranest | 2 | spit 1.0 (five), sweep 1.2, charge 1.1 |
| `hermitcathedral` | The Hermit Cathedral | 36 | 25420 | canyon, shelf | spiralpit | 2 | slam 1.7, charge 1.5 (sideways), ring 1.6 |
| `theveil` | The Veil | 46 | 33460 | trench | gate | 2 | ring 1.45 (closing), whirl 1.2, beam 1.2, rain 1.2 |
| `rootmother` | The Mangrove Mother | 22 | 4060 | mangrove | lilycourt | 1 | sweep 1.45, slam 1.45, rain 1.35 |
| `mooneel` | The Moon Eel | 32 | 10630 | kelp, current | spiralpit | 2 | beam 1.25 (sweeping), charge 1.2, ring 1.3 |

- **Lairs are borrowed**: the lair kind is one of the set pieces that already exist, so The Drowned King sleeps among
  watchers and The Veil behind a gate. No new landmark kinds were made.
- **Spoils**: three bundles (crowns; material and salvage; pearls and glimmer), four relics (fine, rare, epic, mythic,
  one for each place a relic is worn, ids `relic-<boss>-<slot>`) and a fine gun fitting (`gun-<boss>`). Relic stats
  are one formula by slot and rarity. No hulls, and the forge has no rungs for the new trophies.
- **Trophy**: `state.trophies[<boss id>]`. **Taming**: the shared odds (8%, +3% for each level the player is over it,
  between 3% and 60%).
- Over ten seeds every one of the 29 is dealt within 24000 of the mooring at least twice (Xuanwu least: volcano water
  is rare).

## 30. Not done, and not checked

- The two set-piece curiosities from the design study (a whale fall, a lantern run) are not built.
- Chiefs are not hauled: they are fought with the gun and landed with one hook or harpoon.
- Every figure above marked "measured" comes from simulated players in Node, not from a person at the keyboard, and
  nothing in sections 13 to 28 was checked on screen by the author of the rules.
- Prices, recipes and wanderers' offers have had no play-test.
- The worm has not been fought at even level, and its humps are not tied to its moves (the ring comes from the head).
- Allies have no collision with anything but islands. A scout's marks reach as far as a bought chart.
- None of the eighteen new bosses has been killed at even level by a simulated player, and none was seen on screen.
- Ships are only ever sunk by the boat, its companion or its allies: nothing else in the rules sinks a ship.
