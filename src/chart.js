// A chart follows a voyage seed. A recall breaks the trail rather than charting the skipped sea.
globalThis.HushChart = function(game){
  const dialog=document.createElement('dialog');
  dialog.className='sea-chart';
  document.body.append(dialog);
  const $=q=>dialog.querySelector(q),text=(q,v)=>$(q).textContent=v;
  function read(key,fallback){try{return JSON.parse(localStorage.getItem('hushwater-'+key))||fallback}catch{return fallback}}
  function store(key,value){try{localStorage.setItem('hushwater-'+key,JSON.stringify(value))}catch{}}
  function pane(html){dialog.innerHTML=html;if(!dialog.open)dialog.showModal()}
  function hide(){dialog.close();game.reset()}
let trail,seed,lastSample=-1,station,note,timer,home={x:-157,y:105,name:'Mosslight'},zoom=1;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function notice(t){if(!note)return;note.textContent=t;note.hidden=false;clearTimeout(timer);timer=setTimeout(()=>note.hidden=true,3400)}
function record(){if(trail)store('route-'+seed,trail)}
function route(w){
 const s=w.state,b=s.boat;
 if(s.seed!==seed){seed=s.seed;trail=read('route-'+seed,{path:[],ports:[],charge:1,base:null,pin:null});lastSample=-1}
 if(s.time<lastSample)return;
 lastSample=s.time+.6;
 const prev=trail.path.at(-1);
 if(!prev||dist(prev,b)>115){
 trail.path.push({x:Math.round(b.x),y:Math.round(b.y),skip:!prev||dist(prev,b)>540});if(trail.path.length>5000)trail.path.shift();
 const nearby=w.atlasNear(b.x,b.y,1300);
 for(const port of nearby.ports)if(dist(port,b)<1170&&dist(port,home)>500&&!trail.ports.some(p=>p.sea===port.sea))trail.ports.push(port);
 record()}
 const p=trail.pin;
 if(p&&dist(p,b)<115){trail.pin=null;notice('Waypoint reached');record()}
 station.textContent='M · Chart'+(trail.pin?'   '+bearing(b,p)+' '+Math.round(dist(b,p)):'');
}
function bearing(b,p){return ['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(Math.atan2(p.y-b.y,p.x-b.x)*4/Math.PI)+8)%8]}
function unsafe(s){return s.line||s.boss||s.foe||s.haul||s.sinking||s.wrecked||s.errand?.stage==='on'||s.passenger||s.wager||s.trial&&!s.trial.done||s.digging||s.hazards.length||s.shots.some(p=>p.enemy)||s.creatures.some(e=>e.visible&&e.alert&&dist(e,s.boat)<850)||s.event&&dist(s.event,s.boat)<s.event.radius||s.worm&&['stir','rise','fight'].includes(s.worm.stage)}
// Use the same water level and fishing grounds as the simulation. Keep unknown biomes off the chart.
function describeWater(w,q){
 const biome=w.biomeAt(q.x,q.y),far=Math.hypot(q.x,q.y);
 const level=Math.round(HushWorld.dangerAt(biome,far)),gap=level-w.state.level;
 const label=HushWorld.isGround(biome,far)?'Fishing grounds':'Open water';
 return HushWorld.biomes[biome].name+' · '+label+' Lv '+level+(gap>=6?' · High danger':gap>=3?' · Tough':gap<=-5?' · Reduced XP':'');
}
function chart(){
 const w=game.world(),s=w.state,b=s.boat,off=dist(home,b),blocked=unsafe(s),far=off>550;
 const atBase=trail.base&&dist(trail.base,b)<260,atHome=off<275;
 const canSet=far&&w.atPort()&&(s.dockAt?.kind==='island'||w.atlasNear(b.x,b.y,600).ports.some(p=>dist(p,b)<265))&&!blocked&&!atBase,canReturn=far&&!blocked&&(atBase||trail.charge),canVisit=trail.base&&atHome&&!blocked;
 pane('<h2>Voyage chart</h2><p>'+s.sea.name+' · '+describeWater(w,b)+' · Angler Lv '+s.level+'  ／  Home '+bearing(b,home)+' '+Math.round(off)+' units  ／  Recall '+trail.charge+' of 1</p>'+
 '<div class="row"><button id="wide">Whole route</button><button id="local">Nearby</button><button id="clear">Clear pin</button><span id="distance"></span></div><canvas class="chart" width="1080" height="460" aria-label="Click the chart to set a waypoint"></canvas>'+
 '<div id="readout">Hover over explored water for levels. Dotted areas have more small fish.</div><small>Gold line · sailed route　 ◆ port　 ✦ pin　 ▲ you　 /　North is up. Click to mark a bearing. Unseen waters stay dark.</small>'+
 '<h3>Passage</h3><div class="row"><button id="return" '+(canReturn?'':'disabled')+'>'+(atBase?'Sail home free':'Recall to home')+'</button><button id="base" '+(canSet?'':'disabled')+'>'+(trail.base?'Move second home here':'Set second home here')+'</button><button id="visit" '+(canVisit?'':'disabled')+'>Return to second home</button><button id="resume">Resume sailing</button></div>'+
 '<p>'+(blocked?'Travel is unavailable during encounters, active jobs and danger.':(trail.base?'Second home in '+trail.base.name+'. ':'')+'Dock with E to refill your recall. Set a base beside a distant port before docking. Travel between the two homes is free.')+'</p>');
 const cv=$('.chart'),c=cv.getContext('2d'),pts=zoom===1?[home,b,...trail.path,...(trail.base?[trail.base]:[])]:[b];
 const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
 const span=Math.max(zoom===1?3800:1800,(Math.max(...xs)-Math.min(...xs))+1250,((Math.max(...ys)-Math.min(...ys))+950)*108/46),u=1080/span;
 const loc=p=>[540+(p.x-cx)*u,230+(p.y-cy)*u],worldAt=(x,y)=>({x:cx+(x-540)/u,y:cy+(y-230)/u});
 function paint(){
 c.fillStyle='#072c36';c.fillRect(0,0,1080,460);c.save();c.beginPath();
 for(const p of [...trail.path,home,b]){const [x,y]=loc(p),r=Math.max(5,820*u);c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2)}c.clip();
 for(let x=0;x<1080;x+=8)for(let y=0;y<460;y+=8){const q=worldAt(x,y);c.fillStyle=HushWorld.biomes[w.biomeAt(q.x,q.y)].color;c.fillRect(x,y,8,8)}
 c.fillStyle='#07393e40';c.fillRect(0,0,1080,460);
 c.fillStyle='#baffe78f';
 for(let x=10;x<1080;x+=18)for(let y=10;y<460;y+=18){
   const q=worldAt(x,y);
   if(HushWorld.isGround(w.biomeAt(q.x,q.y),Math.hypot(q.x,q.y)))c.fillRect(x,y,2,2);
 }
 c.restore();
 c.strokeStyle='#c5dbd31c';c.lineWidth=1;for(let x=0;x<1080;x+=68)for(let y=0;y<460;y+=68)c.strokeRect(x,y,68,68);
 c.beginPath();for(const p of trail.path){if(p.skip)c.moveTo(...loc(p));else c.lineTo(...loc(p))}c.strokeStyle='#ffdf84';c.lineWidth=3;c.stroke();
 function pin(p,t,clr,align='left'){c.fillStyle=clr;c.font='600 17px "Century Gothic",Avenir,Helvetica,Arial,sans-serif';c.textAlign=align;c.shadowBlur=4;c.shadowColor='#052731';c.fillText(t,...loc(p));c.shadowBlur=0}
 for(const p of trail.ports)pin(p,'◆','#fdf2d1','center');
 for(const p of s.marks||[])if(Number.isFinite(p.x)&&Number.isFinite(p.y))pin(p,'✦','#9fdfff','center');
 pin(home,'◆ Mosslight','#ffe191',off<600?'right':'left');if(trail.base)pin(trail.base,'◆ Second home','#ffe191','right');
 pin(b,'▲ You','#fff','left');
 if(trail.pin){pin(trail.pin,'✦','#ffbb75','center');c.setLineDash([6,6]);c.beginPath();c.moveTo(...loc(b));c.lineTo(...loc(trail.pin));c.strokeStyle='#fff4d5';c.stroke();c.setLineDash([])}
 const length=10**Math.floor(Math.log10(span/5));c.fillStyle='#fff5d4';c.fillRect(26,430,length*u,3);c.font='15px "Century Gothic",Avenir,Helvetica,Arial,sans-serif';c.fillText(length+' units',26,420);c.fillText('N ↑',1018,38);
 text('#distance',trail.pin?'Waypoint '+bearing(b,trail.pin)+' '+Math.round(dist(b,trail.pin))+' units':'');
 const area=q=>[b,home,...trail.path].some(p=>dist(p,q)<=820)?describeWater(w,q):'Uncharted water';
 const point=e=>{const r=cv.getBoundingClientRect(),k=Math.min(r.width/1080,r.height/460);return worldAt((e.clientX-r.left-r.width/2)/k+540,(e.clientY-r.top-r.height/2)/k+230)};
 cv.onpointermove=e=>{const q=point(e);text('#readout',area(q)+' · '+bearing(b,q)+' '+Math.round(dist(b,q))+' units')};
 cv.onpointerleave=()=>text('#readout','Hover over explored water for levels. Dotted areas have more small fish.');
 }
 paint();cv.onclick=e=>{let r=cv.getBoundingClientRect(),k=Math.min(r.width/1080,r.height/460);trail.pin=worldAt((e.clientX-r.left-r.width/2)/k+540,(e.clientY-r.top-r.height/2)/k+230);record();paint()};
 $('#clear').onclick=()=>{trail.pin=null;record();paint()};$('#wide').onclick=()=>{zoom=1;chart()};$('#local').onclick=()=>{zoom=2;chart()};
 $('#base').onclick=()=>{if(canSet){trail.base={x:b.x,y:b.y,name:s.sea.name};record();chart()}};
 const trip=(p,cost)=>{if(cost)trail.charge=0;trail.pin=null;record();game.travel(p);lastSample=-1;route(w);hide();notice('Arrived · '+p.name)};
 $('#return').onclick=()=>{if(canReturn)trip(home,!atBase)};$('#visit').onclick=()=>{if(canVisit)trip(trail.base,false)};$('#resume').onclick=hide;
}

  station=document.createElement('button');station.id='chart-button';station.hidden=true;
  note=document.createElement('div');note.id='chart-note';note.hidden=true;
  document.body.append(station,note);
  const show=()=>{
    if(dialog.open)return hide();
    if(game.blocked())return;
    game.reset();zoom=1;route(game.world());chart();
  };
  station.onclick=show;
  dialog.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'||e.code==='KeyM'){e.preventDefault();hide()}};
  return {show,open:()=>dialog.open,charge(){if(trail){trail.charge=1;record()}},
    update(){const w=game.world();route(w);station.hidden=!!game.blocked()||!!w.state.boss||!!w.state.foe;}
  };
};
