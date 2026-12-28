# Bestiary notes: where the legend creatures and the sleepers come from

This is the design reasoning behind `src/legends.js` (twelve one-of-a-kind creatures) and the three trench
bosses in `src/world.js`. It looks at three sources the brief named and takes a different lesson from each.

## What each source is good at

### 山海经 (Classic of Mountains and Seas): the wrong part in the right place

The book describes animals the way a field guide would: where it lives, what it looks like, what it sounds
like, and what happens if you see or eat it. Almost every entry is built the same way: take one ordinary
animal and swap or multiply one part. A fish with a bird's wings. A fish with a human face. One head on ten
bodies. A turtle with a bird's head and a snake's tail.

Lessons used:

- **One substitution, stated flatly.** The creature stays readable at a glance because only one thing is wrong.
- **The sound is part of the animal.** Entries say "its call is like a mandarin duck" or "like splitting wood".
  The journal lines keep this.
- **An omen comes attached.** Seeing it means a good harvest, or drought, or it keeps fire away. That gives a
  rare sighting a meaning beyond the catch.

### Pokémon: readable silhouettes (method only, nothing copied)

No Pokémon appears in the game. What is borrowed is the design method:

- **One idea per creature**, usually animal + object or animal + element, legible as a silhouette.
- **A simple palette**: two or three colours, with one accent.
- **A face you can read** from far away.

`Kettlepuff` is the one creature built purely this way: a pufferfish that is also a teapot.

### 克苏鲁 / Lovecraft: the wrong scale and the wrong anatomy

Lovecraft's sea things frighten for reasons that have nothing to do with teeth:

- **Scale you cannot take in.** You see a part and work out the rest.
- **Anatomy that will not settle**: too many eyes, eyes that form and close, no fixed outline.
- **Attention.** The horror is being noticed by it. It was asleep; you woke it.
- **It was here first.** Ruins, bones and drowned towns say the sea is very old and you are small.

This is where the boss rules come from: the sleeper is hidden, the only signs are still water, a few bubbles
and a warning line, and the player has to choose to wake it with a hook.

## The twelve legends

| Game name | Source | What was kept | Where it lives |
| --- | --- | --- | --- |
| Wenyao | 文鳐鱼, 山海经·西山经 | Carp body, bird wings, white head, red mouth; seen in a year of good harvest | Shelf, kelp, shoals |
| Chiru | 赤鱬, 山海经·南山经 | Red fish with a human face; calls like a pair of ducks | Shelf, kelp |
| Ranyi | 冉遗鱼, 山海经·西山经 | Fish body, snake head, six feet, ear-shaped eyes; stops bad dreams | Kelp, shoals |
| Xuangui | 旋龟, 山海经·南山经 | Black turtle, bird head, viper tail; voice like splitting wood | Shelf, shoals, kelp |
| Zhubie | 珠蟞鱼, 山海经·东山经 | Shaped like lungs, four eyes, six feet, carries pearls | Kelp, shoals |
| Xixi | 鳛鳛鱼, 山海经·北山经 | Magpie-like fish with ten wings, scales on the feather tips; wards off fire | Shelf, current |
| Heluo | 何罗鱼, 山海经·北山经 | One head, ten bodies; barks like a dog | Current, trench, kelp |
| Kun | 鲲, 庄子·逍遥游 | A fish too big to measure, that will one day become a bird | Current, trench |
| Dagonet | Deep Ones (Lovecraft, original design) | Frog-fish-man, unblinking eyes, webbed hands; it studies the boat | Current, trench |
| Tidespawn | Star-spawn (Lovecraft, original design) | Soft head, beard of feelers, wings too small to use; clearly a juvenile | Trench, current |
| Eyebloom | Shoggoth (Lovecraft, original design) | No fixed shape; eyes open and close across it | Trench, kelp |
| Kettlepuff | Object-animal method | Pufferfish + teapot; whistles and sinks when startled | Shelf, shoals |

Rules they share: each haunts a ruin or a set of bones; each can be caught once per voyage, after which it
never appears again; each dives and bolts if the boat comes at it fast.

## The three sleepers

One sleeps in every stretch of Blackglass Trench. It is hidden on the floor until a cast touches it.

| Name | Idea | How it fights |
| --- | --- | --- |
| Knotmother | Kraken: one eye the width of the boat, a ring of arms | Arms come up through a shadow on the water; two at a time, more when hurt |
| Pale Choir | Shoggoth-like drift of white flesh, mouths and red eyes | Slower, wider strikes, three at a time |
| Drowncoil | The original trench serpent | Fast single strikes; it keeps pace with the boat |

## Ideas not built yet

- 鲛人 (weeping pearl-folk), 蜃 (the clam whose breath makes mirages: a false island), 夔 (one-legged storm
  beast), 禺强 (the sea god with a fish's body and human hands) as a non-hostile encounter.
- A legend's omen changing the world for a while (Wenyao: more fish; Xixi: pirates' shells miss).
- Bosses that change the water around them before they are seen (colour draining, fish leaving).
