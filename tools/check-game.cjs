// Run from the repository root. Skip portrait painting, retain all species and their rules.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
for(const module of ['creature-catalog','legends','bestiary','boats','world']){
  let source=fs.readFileSync('src/'+module+'.js','utf8');
  if(module==='legends')source=source.replace('Object.entries(painters)','[]');
  if(module==='bestiary')source=source.replace('const paint = (id, draw, seed) => {','$&return;');
  vm.runInThisContext(source,{filename:module+'.js'});
}
const H=globalThis.HushWorld;
const port={x:-157,y:105};
function game(save={}) {
  return H.create({seed:4,save:{version:1,rev:2,...save}});
}
function first(w){
  const e=w.state.schools.find(f=>f.id==='first-reef');
  for(let i=0;i<150&&!(e.shown>.35);i++)w.update(.05);
  assert.ok(e.shown>.35);
  return e;
}
function hook(w){
  const e=first(w),s=w.state;
  assert.ok(w.cast(e.x,e.y));
  for(let i=0;i<150&&s.line?.phase!=='bite';i++)w.update(.05);
  assert.ok(w.fish());
  assert.ok(s.reel);return s.reel;
}
function finish(w,answers){
  const s=w.state,r=hook(w),start=s.time,b={...s.boat};
  function advance(t){
    for(let i=0;i<300&&s.reel&&r.time<t-1e-6;i++)w.update(Math.min(.035,t-r.time),{x:1,y:1});
  }
  for(const [i,grade] of answers.entries()){
    if(grade==='miss')continue;
    advance(r.first+i*r.interval+(grade==='good'?.32*r.window:0));
    assert.equal(w.reel(),grade);assert.equal(w.reel(),false);
  }
  advance(r.duration+.1);
  assert.deepEqual(s.boat,b);assert.equal(start,s.time);
  assert.equal(s.reel,null);assert.equal(s.line,null);
  return s.catches;
}
for(const seed of [4,5,19]){
  assert.equal(finish(game({seed}),['perfect','perfect','miss']),1);
  assert.equal(finish(game({seed}),['miss','good','good']),1);
  assert.equal(finish(game({seed}),['miss','miss','good']),0);
}
const start={xp:H.xpForLevel(14),boat:port,credits:3000,materials:{fiber:50,scale:55,plate:50,pearl:8},trophies:{flintjaw:1,sailspear:2},
  boats:['lugger','koi','whaler','gunboat'],gear:{cannon:3},friends:['reeffry'],tamed:{reeffry:true},companion:'reeffry'};
{
  const w=game(start),s=w.state,op=w.interact;
  assert.equal(w.tackle().rod.id,'reed');
  assert.equal(s.gear.rod,4);
  assert.ok(!op('buyRod','trade'));
  assert.ok(op('buyRod','fine'));assert.ok(op('useBoat','lugger'));
  assert.equal(w.tackle().reach,w.tackle().base);
  assert.ok(op('craftSlot','guides'));assert.ok(op('craftSlot','grip'));
  assert.ok(op('forge','rod-sailspear')); // No lower trophy is required.
  assert.ok(op('buyRod','glass'));assert.ok(op('useBoat','koi'));
  assert.equal(w.tackle().set,H.sets[1]);
  assert.ok(op('wear','fine'));assert.ok(op('wear','glass'));
  const restored=game(w.serialize());
  assert.deepEqual(restored.tackle(),w.tackle());
  assert.ok(op('useBoat','whaler'));assert.ok(op('forge','rod-flintjaw'));
  assert.equal(w.tackle().set,H.sets[2]);
  w.travel({x:0,y:0});const e=first(w);e.species='cairnback';
  assert.ok(w.cast(e.x,e.y));assert.equal(e.tiredUntil,s.time+30);
  assert.ok(w.harpoon(e.x,e.y));assert.equal(s.haul.wind,.15);
}
{
  const w=game({seed:5,rodCase:['fine'],worn:{rod:'fine'}});
  finish(w,['perfect','perfect','good']);assert.equal(w.state.level,2);
  assert.equal(w.tackle().rod.id,'fine');
}
{
  const w=game({...start,boatId:'gunboat',gunMods:['gun-rime','gun-coals','gun-chimney']});
  const s=w.state;
  assert.equal(s.hardware.length,3);
  assert.equal(s.installed.shot,'gun-rime');assert.equal(s.installed.barrel,'gun-chimney');
  assert.ok(w.interact('fitPart','barrel'));
  assert.ok(w.interact('buyPart','bore'));assert.ok(w.interact('fitPart','bore'));
  assert.ok(w.interact('buyPart','fan'));assert.ok(!w.interact('fitPart','fan'));
  assert.ok(w.fire(300,100));assert.equal(s.shots.length,1);assert.equal(s.shots[0].pierce,true);
  assert.ok(w.interact('fitPart','barrel'));assert.ok(w.interact('fitPart','fan'));
  const v=game(w.serialize());
  assert.deepEqual(v.state.installed,s.installed);
  assert.ok(v.fire(150,150));assert.equal(v.state.shots.length,6);
  assert.equal(new Set(v.state.shots.map(b=>b.dx)).size,3);
  assert.equal(H.gunBuild(v.state).range,322);
}
console.log('Passed Breach, angler progression, purchases, slot crafts, trophy forge, three sets, harpoon setup, gun migration, volleys and save restoration.');
