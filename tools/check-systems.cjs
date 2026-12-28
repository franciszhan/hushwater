// Integration boundaries exercised without a browser. Run with node tools/check-systems.cjs.
const assert = require('node:assert/strict');
for (const name of ['equipment', 'spatial', 'navigation', 'projectiles', 'render-pools']) require('../src/' + name + '.js');

{
  const state = {worn: {}, level: 1, buffs: []};
  let recalculations = 0;
  const kit = HushEquipment.create({
    state, petBy: () => null,
    perksOf(mate, worn) {
      recalculations++;
      return {speed: mate ? 2 : 0, damage: worn?.rod ? 3 : 0};
    },
    items: {drink: {stats: {damage: 7}}}, blessings: {sun: {stats: {speed: 5}}}
  });
  for (let i = 0; i < 1000; i++) assert.equal(kit.perks().damage, 0);
  assert.equal(recalculations, 1);
  kit.wear('rod', 'fish');
  assert.equal(kit.perks().damage, 3);
  state.companion = 'pal';
  state.blessing = {key:'sun'};
  assert.equal(kit.perks().speed, 7);
  state.blessing = null;
  assert.equal(kit.perks().speed, 2);
  state.buffs.push({id:'drink'});
  kit.invalidate();
  assert.equal(kit.perks().damage, 10);
  state.buffs.pop();
  kit.invalidate();
  assert.equal(kit.perks().damage, 3);
  state.level++;
  assert.equal(kit.perks().damage, 3.004);
  kit.wear('rod', null);
  assert.equal(kit.perks().damage, .004);
}

{
  // A large body can overlap several cells. Preserve insertion order even across negative coordinates.
  const grid = new HushGrid(100);
  const items = [{x:103, y:2, r:105}, {x:-50, y:5, r:50}, {x:0, y:100, r:1}];
  grid.rebuild(items, item => item.r);
  assert.deepEqual(grid.query(-1, -1, 1, 1, []), items.slice(0, 2));
  grid.rebuild([], item => item.r);
  assert.deepEqual(grid.query(-300, -300, 300, 300, []), []);
}

{
  // Distant passive animals reuse a padded list. A new island, a forceful shove or
  // the player approaching must immediately restore a fresh search.
  const state = {boat:{x:0, y:0}, time:0, islands:Array.from({length:8}, (_,i)=>({x:-500-i*50,y:0,radius:12}))};
  const fish = {id:1, species:'fish', x:1800, y:0, angle:0, size:20};
  const original = HushGrid.prototype.query;
  let searches = 0;
  HushGrid.prototype.query = function (...args) { searches++; return original.apply(this, args); };
  try {
    const {advance} = HushNavigation.create({state, species:{fish:{}}, turn:()=>{}, clamp:(v,a,b)=>Math.max(a,Math.min(b,v))});
    const step = () => { advance(fish,0,10,.01,1); state.time+=.01; };
    for (let i=0;i<8;i++) step();
    assert.equal(searches,1);
    fish.x += 100;
    step();
    assert.equal(searches,2);
    const x = fish.x;
    state.islands.push({id:'new', x:x+36, y:0, radius:10});
    step();
    assert.equal(searches,3);
    assert.equal(fish.x,x);
    state.boat.x = x;
    step(); step();
    assert.equal(searches,5);
    state.boat.x = 0;
    state.line = {targetId:fish.id};
    step(); step();
    assert.equal(searches,7);
  } finally { HushGrid.prototype.query = original; }
}

{
  // Swept collisions through multiple cells, a pierced second hull, and splash damage.
  const entities = new Map();
  function enemy(id,x,y=0,size=20) {
    const item={id,x,y,size,species:'ship',visible:true};
    entities.set(id,item);
    return item;
  }
  const shot = () => ({flat:true,x:-450,y:0,dx:1,dy:0,age:0,speed:10000,range:1100,gone:0,damage:10,radius:40});
  const state={shots:[]}, hits=[];
  const update = HushProjectiles.create({state,entities,species:{ship:{hostile:true}},armById:{},
    shootable:()=>true, wound:(item,data,n)=>hits.push([item.id,n]), wormStruck:()=>false,
    signal:()=>{}, distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)});
  enemy('second',310);
  enemy('first',-110);
  enemy('splash',300,30);
  enemy('beyond',700);
  state.shots.push({...shot(),pierce:1});
  update(.1);
  assert.deepEqual(hits,[['first',10],['second',10],['splash',5]]);
  assert.equal(state.shots.length,0);
  hits.length=0;
  entities.clear();
  enemy('previous',-200);
  enemy('last',-200);
  state.shots.push({...shot(),radius:0});
  update(.1);
  assert.deepEqual(hits,[['last',10]]);
}

{
  const pools=HushRenderPools.create();
  let disposed=0;
  const model=()=>({dispose(){disposed++;}});
  const one=model();
  pools.shots.release('laser',one,0);
  assert.equal(pools.shots.take('bow'),null);
  assert.equal(pools.shots.take('laser'),one);
  assert.equal(pools.shots.take('laser'),null);
  for(let i=0;i<30;i++) pools.shots.release('bow',model(),1);
  assert.equal(disposed,14);
  pools.expire(22);
  assert.equal(disposed,30);
  pools.expire(Infinity);
  assert.equal(disposed,30);
}
console.log('Passed equipment invalidation, spatial ordering, distant steering, projectile collisions and pool lifetime.');
