// Run from the repository root. Deterministic voyage checks, independent of browser saves.
const assert = require('node:assert/strict');
for (const file of require('./simulation-files.cjs')) require('../src/' + file);
const H = globalThis.HushWorld;
function voyage(level = 1, extra = {}) {
  const events = [];
  const w = H.create({seed:4, save:{version:1, rev:2, curve:H.XP_CURVE, xp:H.xpForLevel(level), story:{chapter:0}, ...extra},
    emit:e => events.push(e)});
  const s = w.state, fish = s.schools.find(e => e.id === 'first-reef');
  function tick(n) { for (let i=0; i<n; i++) w.update(.05); }
  function hook(species = 'reeffry', fishLevel = level) {
    Object.assign(fish, {species, level:fishLevel, size:H.species[species].size, shown:1});
    assert.ok(w.cast(fish.x,fish.y));
    for (let i=0; i<80 && s.line?.phase !== 'bite'; i++) tick(1);
    assert.ok(w.fish());
    assert.equal(s.reel.id, fish.id);
    return s.reel;
  }
  function advance(t) {
    const r=s.reel;
    while (s.reel && r.time < t-1e-6) w.update(Math.min(.05,t-r.time));
  }
  return {w,s,fish,tick,hook,advance,events};
}
{
  const {w,s,fish,tick,hook,advance} = voyage();
  assert.deepEqual(s.quests.map(q=>q.kind), ['catch','sell','raise']);
  const r=hook();
  assert.equal(r.simple,true);
  assert.deepEqual(r.moves,['leap','leap','leap']);
  for(const t of r.times) {advance(t); assert.equal(w.reel(),'perfect');}
  advance(r.duration+.1);
  assert.equal(fish.visible,false);
  assert.equal(s.inventory.reeffry,1);
  tick(80);
  assert.equal(fish.visible,false);
  assert.equal(s.level,1);
  assert.equal(s.quests[0].have,1);
  assert.equal(s.receipts.length,1);
  const saved = w.serialize(), resumed = voyage(1,saved);
  assert.equal(resumed.fish.visible,false);
  assert.deepEqual(resumed.s.receipts,s.receipts);
  assert.deepEqual(resumed.s.quests,s.quests);
  resumed.tick(880);
  assert.equal(resumed.fish.visible,true);
  assert.equal(resumed.w.serialize().restock[fish.id],undefined);
  const crowns=s.credits, scales=s.materials.scale, reward=s.quests[1].reward;
  w.travel(s.port);
  assert.ok(w.interact('sell','reeffry'));
  assert.equal(s.credits,crowns+H.species.reeffry.value+reward.crowns);
  assert.equal(s.materials.scale,scales);
  assert.equal(s.receipts[0].title,'Sell a catch');
  assert.ok(!w.interact('sell','reeffry'));
  assert.equal(new Set(s.quests.map(q=>q.kind)).size,3);
  assert.equal(s.quests[1].kind,'variety');
}
{
  const {w,s,fish,tick} = voyage(3);
  fish.shown=1;
  assert.ok(w.net(fish.x,fish.y));
  tick(18);
  assert.equal(fish.visible,false);
  assert.ok(s.inventory.reeffry>=2);
}
{
  const {w,s,fish,tick}=voyage(14);
  Object.assign(fish,{species:'cairnback',shown:1,level:14,size:300});
  assert.ok(w.harpoon(fish.x,fish.y));
  for(let i=0;i<300 && s.haul;i++) {
    if (Math.abs(s.haul.at-s.haul.t)<.03) w.strike();
    tick(1);
  }
  assert.equal(s.inventory.cairnback,1);
  assert.equal(fish.visible,false);
  assert.equal(s.story.haul,1);
}
{
  const large=voyage(16,{catches:8}).hook('glowshark');
  assert.ok(!large.moves.includes('leap'));
  assert.equal(large.moves.at(-1),'rush');
  const {w,hook,advance,s}=voyage(14,{catches:8});
  const r=hook('needleeel');
  assert.ok(r.window<.8 && r.beats>=4);
  const fake=r.feints.findIndex(Boolean);
  assert.ok(fake>0);
  for (let i=0;i<r.beats;i++) {
    if (i===fake) {
      advance(r.feints[i]);
      assert.equal(w.reel(),'miss');
      advance(r.times[i]); assert.equal(w.reel(),false);
    } else { advance(r.times[i]); assert.equal(w.reel(),'perfect'); }
  }
  advance(r.duration+.1);
  assert.equal(s.catches,9);
}
{
  // Save conversion preserves levels and the fraction of a level already earned.
  const previous=l=>{const n=l-1;return Math.round(12*n+2.6*n*(n+1)+.52*n*(n+1)*(2*n+1)/6)};
  for(let l=1;l<=50;l++){
    const xp=previous(l), half=l===50?0:Math.floor((previous(l+1)-xp)/2);
    const converted=H.carryXp({curve:2,xp:xp+half});
    assert.equal(H.levelFor(converted),l);
    assert.equal(H.carryXp({curve:H.XP_CURVE,xp:converted}),converted);
    if(l<50)assert.ok(Math.abs((converted-H.xpForLevel(l))/(H.xpForLevel(l+1)-H.xpForLevel(l))-half/(previous(l+1)-xp))<.011);
  }
}
{
  const {w,s,tick,events}=voyage();
  const near=w.atlasNear(0,0,4300).lairs;
  assert.ok(near.some(e=>e.level===s.level+5));
  const site=near[0];
  w.travel({x:site.x+145,y:site.y});tick(15);
  assert.equal(s.boss.stage,'stalk');
  assert.equal(s.gaze,null);
  assert.ok(!events.some(e=>e.type==='gaze'));
  const grave=w.graveyards(0,0,8500)[0];
  w.travel(grave);tick(106);
  assert.equal(s.worm.stage,'stir');
  assert.equal(s.gaze.id,grave.wormId);
  w.travel({x:0,y:0});tick(35);
  assert.equal(s.gaze,null);
}
for (const [shape,kind] of [['circle','slam'],['line','beam'],['cone','sweep'],['ring','ring']]) {
  const {s,fish,tick,events}=voyage();
  const hit={id:100,from:fish.id,species:fish.species,kind,shape,x:-50,y:0,t:0,warn:.08,live:.8,
    radius:50,width:50,length:200,angle:0,spread:1,harm:25};
  s.hazards.push(hit,{...hit,id:101});
  tick(1);assert.equal(s.boat.hull,100);
  tick(1);assert.equal(s.boat.hull,75);
  assert.ok(s.boat.vx>150);
  tick(5);assert.ok(s.boat.x>20);
  assert.equal(events.filter(e=>e.type==='damage'&&e.impact).length,1);
  assert.ok(events.some(e=>e.type==='strike'&&e.shape===shape));
}
{
  // A keeper is a level 4 challenge. Old saves part-way through the reordered lessons skip paid steps.
  const fresh = voyage(4,{story:{step:5,chapter:1}});
  fresh.tick(1);
  assert.equal(fresh.s.story.now.text,'Defeat the first lamp keeper');
  const old = voyage(10,{story:{step:8,chapter:1,haul:1}});
  const resumed = voyage(1, old.w.serialize());
  resumed.s.lamps=1;
  resumed.tick(2);
  assert.equal(resumed.s.story.step,9);
  assert.equal(resumed.s.receipts.length,1);
}
{
  // Evading a warned strike still produces water effects, with no damage or displacement.
  const {fish,s,events,tick}=voyage();
  s.hazards.push({id:5,from:fish.id,species:fish.species,kind:'rain',shape:'circle',
    x:160,y:90,radius:40,t:0,warn:.1,live:.25,harm:20});
  tick(10);
  assert.equal(events.filter(e=>e.type==='strike').length,1);
  assert.equal(s.boat.hull,100);
  assert.equal(s.boat.vx,0);
}
{
  // Sample each nearby sea once. One large radar query would skip seas between the two radar rings.
  let low=0, mid=0, high=0;
  for(let seed=1;seed<=20;seed++) {
    // Observe the underlying bands without the novice level cap.
    const w=H.create({seed,save:{version:1,rev:2,seed,curve:H.XP_CURVE,xp:H.xpForLevel(50)}}), seen=new Set();
    for(let x=-4;x<=4;x++) for(let y=-4;y<=4;y++) {
      for(const l of w.atlasNear(x*3200,y*3200,0).lairs) {
        const far=Math.hypot(l.x,l.y);
        if(seen.has(l.sea) || far>8700) continue;
        seen.add(l.sea);
        assert.ok(far>=3000 && (far>=4600 || l.level<=25));
        if(l.level<=15) low++;
        else if(l.level<=30) mid++;
        else if(l.level===50) high++;
      }
    }
  }
  console.log('Lairs within 8700 across 20 seeds', {low,mid,high});
  assert.ok(low>=20 && mid>=15 && high<=4);
}
console.log('Passed catch removal, restocking, sales, tasks, saves, net, harpoon, feints, rushes, lairs, worm gaze and impact physics.');
