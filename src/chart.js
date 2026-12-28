// Map memory belongs to the voyage seed. Travel reveals the destination, never the water skipped.
globalThis.HushChart = function(game) {
  'use strict';
  const dialog=document.createElement('dialog'), station=document.createElement('button');
  const art=HushCartography, radius=art.reach, home={x:-157,y:105,name:'Mosslight Mooring'};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), $=q=>dialog.querySelector(q);
  const icon=id=>'<svg aria-hidden="true"><use href="#h-icon-'+id+'"/></svg>';
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  dialog.className='sea-chart';dialog.setAttribute('aria-label','Sea chart');
  station.id='chart-button';station.hidden=true;station.title='Open chart (M)';
  station.setAttribute('aria-label',station.title);station.setAttribute('aria-keyshortcuts','M');
  station.innerHTML='<kbd>M</kbd>';
  document.body.append(station,dialog);

  let seed,trail,lastSample=-1,visited,frame,drag,selection;
  const camera={x:0,y:0,scale:1,width:0,height:0};
  const layers={fish:true,anchor:true,skull:true,route:true};
  const fog=document.createElement('canvas');
  const cell=p=>Math.round(p.x/140)+','+Math.round(p.y/140);
  function record(){
    try{localStorage.setItem('hushwater-route-'+seed,JSON.stringify(trail))}catch{}
  }
  function route(w,force=false) {
    const s=w.state,b=s.boat;
    if(seed!==s.seed) {
      seed=s.seed;lastSample=-1;
      let old;
      try{old=JSON.parse(localStorage.getItem('hushwater-route-'+seed))}catch{}
      trail={path:[],ports:[],charge:1,base:null,pin:null,islands:{},lairs:{},seen:{},...old};
      for(const p of trail.path)trail.seen[cell(p)]??=[p.x,p.y];
      visited=Object.values(trail.seen).map(([x,y])=>({x,y}));
    }
    if(!force && s.time<lastSample)return;
    lastSample=s.time+.45;
    const prev=trail.path.at(-1), moved=!prev||dist(prev,b)>110;
    let changed=false;
    if(moved||force) {
      if(moved) {
        const p={x:Math.round(b.x),y:Math.round(b.y),skip:!prev||dist(prev,b)>540};
        trail.path.push(p);if(trail.path.length>5000)trail.path.shift();
        if(!trail.seen[cell(p)]){trail.seen[cell(p)]=[p.x,p.y];visited.push(p)}
        changed=true;
      }
      const around=w.atlasNear(b.x,b.y,radius);
      for(const p of around.ports)if(dist(p,b)<radius && dist(p,home)>500 && !trail.ports.some(t=>t.sea===p.sea)){
        trail.ports.push(p);changed=true;
      }
      for(const p of around.lairs)if(dist(p,b)<radius) {
        trail.lairs[p.sea]={x:p.x,y:p.y,boss:p.boss,slain:p.slain,level:p.level};changed=true;
      }
      for(const p of s.islands)if(dist(p,b)<radius && !trail.islands[p.id]) {
        trail.islands[p.id]=[p.x,p.y,p.radius,p.angle||0,p.variant||0];changed=true;
      }
    }
    if(trail.pin && dist(trail.pin,b)<115) {
      trail.pin=null;changed=true;game.arrived();
    }
    if(changed)record();
  }
function unsafe(s){return s.line||s.boss||s.foe||s.haul||s.sinking||s.wrecked||s.errand?.stage==='on'||s.passenger||s.wager||s.trial&&!s.trial.done||s.digging||s.hazards.length||s.shots.some(p=>p.enemy)||s.creatures.some(e=>e.visible&&e.alert&&dist(e,s.boat)<850)||s.event&&dist(s.event,s.boat)<s.event.radius||s.worm&&['stir','rise','fight'].includes(s.worm.stage)}

  const glyphs={
    route:'M3 18Q9 5 12 13T21 5M3 16v4m18-17v4',
    center:'M12 2v5m0 10v5M2 12h5m10 0h5M12 4a8 8 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0',
    fit:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
    plus:'M4 12h16M12 4v16', minus:'M4 12h16',
    home:'M3 11l9-8 9 8M6 9v11h12V9m-8 11v-6h4v6'
  };
  const image=id=>glyphs[id]?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[id]+'"/></svg>':icon(id);
  function control(id,pic,label,caption='') {
    return '<button id="'+id+'" title="'+label+'" aria-label="'+label+'">'+image(pic)+caption+'</button>';
  }
  dialog.innerHTML='<canvas class="chart" tabindex="0" aria-label="Drag to pan, scroll to zoom, click water to inspect it. Shift-click to pin. Arrow keys pan, Enter inspects the center."></canvas>'+
    '<div class="chart-frame"></div><header><div></div><h2></h2></header>'+
    '<nav aria-label="Chart layers">'+[['anchor','Ports'],['fish','Habitat borders'],['skull','Lairs'],['route','Sailed route']].map(([id,name])=>control('layer-'+id,id,name)).join('')+'</nav>'+
    '<div class="chart-zoom">'+control('local','center','Center on boat')+control('wide','fit','Fit voyage')+control('plus','plus','Zoom in')+control('minus','minus','Zoom out')+'</div>'+
    control('resume','close','Close chart (M)')+'<div class="passage"></div><div class="chart-tip" hidden></div>'+
    '<div class="pin-state" hidden>'+icon('flag')+'<span></span>'+control('clear','close','Clear waypoint')+'</div>'+
    '<aside hidden aria-live="polite"><div class="catch-head"><h3></h3>'+control('dismiss','close','Close habitat')+'</div><div class="catch-list"></div>'+control('pin','flag','Set waypoint','Mark course')+'</aside>'+
    '<div class="chart-hints">'+icon('wheel')+' Zoom <i></i>'+icon('click')+' Inspect <i></i> Drag to pan</div>';
  const cv=$('.chart'),g=cv.getContext('2d'),tip=$('.chart-tip');
  const worldAt=(x,y)=>({x:camera.x+(x-camera.width/2)/camera.scale,y:camera.y+(y-camera.height/2)/camera.scale});
  const project=p=>[camera.width/2+(p.x-camera.x)*camera.scale,camera.height/2+(p.y-camera.y)*camera.scale];
  const pos=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  let known=()=>false,hits=[],minScale,fit;
  function measure() {
    const width=camera.width=cv.clientWidth,height=camera.height=cv.clientHeight,dpr=Math.min(devicePixelRatio,2);
    cv.width=Math.round(width*dpr);cv.height=Math.round(height*dpr);g.setTransform(dpr,0,0,dpr,0,0);
    const b=game.world().state.boat;
    let left=b.x,right=b.x,top=b.y,bottom=b.y;
    for(const p of [home,...visited,trail.base,trail.pin])if(p) {
      left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
    }
    fit={x:(left+right)/2,y:(top+bottom)/2,scale:Math.min((width-156)/(right-left+1700),(height-125)/(bottom-top+1700))};
    minScale=Math.min(.05,fit.scale);
  }
  function center(){
    deselect();const b=game.world().state.boat;
    camera.x=b.x;camera.y=b.y;camera.scale=Math.min(camera.height/2120,camera.width/2040);paint();
  }
  function zoom(factor,x=camera.width/2,y=camera.height/2) {
    const p=worldAt(x,y);
    camera.scale=clamp(camera.scale*factor,minScale,1.7);
    const q=worldAt(x,y);camera.x+=p.x-q.x;camera.y+=p.y-q.y;
    schedule();
  }
  function schedule(){
    tip.hidden=true;
    if(!frame)frame=requestAnimationFrame(()=>{frame=null;if(dialog.open)paint()});
  }
  function drawGrid(width,height,u) {
    const unit=2**Math.round(Math.log2(132/u/100))*100, gap=unit*u;
    const [sx,sy]=project({x:0,y:0});
    g.lineWidth=1;g.strokeStyle='#c7ead512';g.beginPath();
    for(let x=sx%gap;x<width;x+=gap){g.moveTo(x,0);g.lineTo(x,height)}
    for(let y=sy%gap;y<height;y+=gap){g.moveTo(0,y);g.lineTo(width,y)}
    g.stroke();
    g.strokeStyle='#ffedc4af';g.beginPath();g.moveTo(36,height-40);g.lineTo(36,height-35);g.lineTo(36+gap,height-35);g.lineTo(36+gap,height-40);g.stroke();
    g.textAlign='center';g.fillStyle='#efdfb9';g.font='12px "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif';
    g.fillText(unit>=1000?(unit/1000)+' km':unit+' m',36+gap/2,height-46);
    if(width>650)art.compass(g,width-85,138,43);
  }
  // Inked symbols stay the same size through zooms. The boat, port, and selected course have priority.
  const paths={
    anchor:'M0 -5a3 3 0 1 0 -.01 0M0 -5V9M-5 -2H5M-9 2Q-7 8 0 9Q7 8 9 2M-10 5L-9 2L-6 4M6 4L9 2L10 5',
    skull:'M-4 8v-3C-13 2 -9 -9 0 -9S13 2 4 5V8ZM-5 -1a1.5 1.5 0 1 0 .01 0M3 -1a1.5 1.5 0 1 0 .01 0M0 6V8',
    flag:'M-5 10V-9L8 -5L-5 1',star:'M0 -11 Q1 -1 10 0 Q1 1 0 11 Q-1 1 -10 0 Q-1 -1 0 -11Z'
  };
  for(const k of Object.keys(paths))paths[k]=new Path2D(paths[k]);
  const colors={anchor:'#ffdb8c',skull:'#ff9477',flag:'#ffab65',star:'#fff3ae'};
  function marker(p,type,name,label='',always=false) {
    const [x,y]=project(p);
    if(type==='anchor'&&hits.some(h=>Math.hypot(x-h.x,y-h.y)<33))return;
    if(x<0||y<0||x>=camera.width||y>=camera.height||(!always&&!known(x,y)))return;
    if(type!=='flag' && trail.pin && dist(p,trail.pin)*camera.scale<36)return;
    if(!always&&hits.some(h=>Math.hypot(x-h.x,y-h.y)<42))return;
    const color=colors[type];
    g.save();g.translate(x,y);g.shadowColor='#001521';g.shadowBlur=8;
    g.fillStyle='#082731ed';g.strokeStyle=color;g.lineWidth=1.4;
    g.beginPath();g.arc(0,0,17,0,Math.PI*2);g.fill();g.stroke();
    g.shadowBlur=0;g.lineCap='round';g.lineJoin='round';g.lineWidth=1.8;
    g.stroke(paths[type]);if(type==='star'||type==='flag'){g.fillStyle=color;g.fill(paths[type])}
    if(label) {
      g.font='600 13px "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif';g.textAlign='center';g.strokeStyle='#092530';g.lineWidth=4;
      g.strokeText(label,0,36);g.fillStyle=color;g.fillText(label,0,36);
    }
    g.restore();hits.push({x,y,p,name});
  }
  function paint(){
    const w=game.world(),s=w.state,b=s.boat,{width,height,scale:u}=camera;
    const [bx,by]=project(b);
    hits=[];tip.hidden=true;
    known=art.terrain(fog,w,camera,[...visited,b,home],radius,layers.fish,selection);
    g.drawImage(fog,0,0,width,height);
    drawGrid(width,height,u);
    // Low waves over sounded waters. Positions are stable while panning.
    const step=2**Math.round(Math.log2(54/u)),start=worldAt(0,0);
    g.strokeStyle='#daffef40';g.lineWidth=1;g.beginPath();
    for(let j=Math.floor(start.y/step);j*step<start.y+height/u;j++){
      for(let i=Math.floor(start.x/step);i*step<start.x+width/u;i++){
        const phase=i*71+j*43, [x,y]=project({x:(i+.43*Math.cos(phase))*step,y:(j+.35*Math.sin(phase*4))*step});
        if(x<8||y<0||x>=width-8||y>=height||!known(x,y))continue;
        g.moveTo(x-6,y);g.quadraticCurveTo(x-3,y-3,x,y);g.quadraticCurveTo(x+3,y+3,x+6,y);
      }
    }
    g.stroke();
    for(const [a,b,r,angle,v] of Object.values(trail.islands)){
      const [x,y]=project({x:a,y:b});
      if(x>=0&&y>=0&&x<width&&y<height&&known(x,y))art.island(g,x,y,r*u,angle,v);
    }
    if(layers.route) {
      g.beginPath();
      for(const p of trail.path)if(p.skip)g.moveTo(...project(p));else g.lineTo(...project(p));
      if(trail.path.length)g.lineTo(bx,by);
      g.strokeStyle='#102e39a0';g.lineWidth=4;g.stroke();
      g.strokeStyle='#ffde98';g.lineWidth=1.7;g.setLineDash([4,5]);g.stroke();g.setLineDash([]);
    }
    if(trail.pin){
      g.beginPath();g.moveTo(bx,by);g.lineTo(...project(trail.pin));
      g.strokeStyle='#fff3ce';g.lineWidth=2;g.setLineDash([8,6]);g.stroke();g.setLineDash([]);
    }
    hits.push({x:bx,y:by,p:b,name:'Your boat'});
    if(layers.anchor){
      if(trail.base)marker(trail.base,'anchor',trail.base.name,'Second home',true);
      marker(home,'anchor',home.name,'Mosslight',true);
      for(const port of trail.ports)marker(port,'anchor',port.kind==='island'?'Trading port':'Tea house');
    }
    if(layers.skull)for(const l of Object.values(trail.lairs))if(!l.slain)marker(l,'skull',HushWorld.species[l.boss].name+' · Lv '+l.level);
    if(s.lamp)marker(s.lamp,'star','Lamp '+(s.lamp.n+1)+' · Lv '+s.lamp.level,'',true);
    for(const p of s.marks||[])if(Number.isFinite(p.x))marker(p,'star','Discovery');
    if(selection){
      const [x,y]=project(selection);
      g.save();g.strokeStyle='#ffe8aa';g.lineWidth=1.5;g.setLineDash([5,4]);
      g.beginPath();g.arc(x,y,18,0,Math.PI*2);g.stroke();
      g.fillStyle='#fff5d4';g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();g.restore();
      const panel=$('aside');
      panel.style.left=(x>width/2?32:width-panel.offsetWidth-32)+'px';
    }
    if(trail.pin)marker(trail.pin,'flag','Clear waypoint','',true);
    g.save();g.translate(bx,by);g.rotate(b.angle);
    g.fillStyle='#f7fffa2e';g.beginPath();g.moveTo(0,0);g.arc(0,0,54,-.45,.45);g.fill();
    g.strokeStyle='#fffdeaa6';g.lineWidth=1.5;g.beginPath();g.arc(0,0,21,0,Math.PI*2);g.stroke();
    g.fillStyle='#ffffef';g.strokeStyle='#0b2936';g.lineWidth=2.5;g.shadowBlur=8;g.shadowColor='#03222e';
    g.beginPath();g.moveTo(16,0);g.lineTo(-11,-10);g.lineTo(-6,0);g.lineTo(-11,10);g.closePath();g.fill();g.stroke();g.restore();
    $('.pin-state').hidden=!trail.pin;
    if(trail.pin)$('.pin-state span').textContent=Math.round(dist(b,trail.pin))+' m';
    $('#plus').disabled=u>=1.7;$('#minus').disabled=u<=minScale;
  }
  function passage(){
    const w=game.world(),s=w.state,b=s.boat,off=dist(home,b),blocked=unsafe(s);
    const atBase=trail.base&&dist(trail.base,b)<260,far=off>550;
    const canSet=far&&w.atPort()&&(s.dockAt?.kind==='island'||w.atlasNear(b.x,b.y,600).ports.some(p=>dist(p,b)<265))&&!atBase;
    const row=$('.passage');
    row.replaceChildren();
    function action(id,glyph,label,title,allowed,run){
      row.insertAdjacentHTML('beforeend',control(id,glyph,blocked?'Finish the encounter or job first':title,label));
      const button=$('#'+id);button.disabled=blocked||!allowed;
      button.onclick=()=>{if(!button.disabled)run()};
    }
    function trip(p,cost){
      if(cost)trail.charge=0;
      trail.pin=null;record();game.travel(p);lastSample=-1;route(w,true);hide();game.arrived();
    }
    if(far)action('return','home',atBase?'Sail home':'Recall',atBase?'Free passage to Mosslight':trail.charge?'Use one recall to return to Mosslight':'Dock to recharge',atBase||trail.charge,()=>trip(home,!atBase));
    if(canSet)action('base','anchor',trail.base?'Move base':'Set base','Free passage between both ports',true,()=>{
      trail.base={x:b.x,y:b.y,name:s.sea.name};record();passage();paint();
    });
    if(trail.base&&off<275)action('visit','anchor',trail.base.name,'Sail to your second home',true,()=>trip(trail.base,false));
    $('.chart-hints').hidden=!!row.childElementCount;
  }
  function deselect(){
    selection=null;$('aside').hidden=true;
  }
  function inspect(p) {
    selection=p;tip.hidden=true;
    const w=game.world(),area=w.ecology(p.x,p.y);
    const list=$('.catch-list');
    list.replaceChildren();
    $('aside h3').textContent=HushWorld.biomes[area.biome].name+' · Lv '+area.level;
    // Three common rod catches in descending ecological weight, before bait bonuses.
    for(const {id} of w.rodPool(p.x,p.y).slice(0,3)){
      const row=document.createElement('div');
      const url=globalThis.HushGallery?.[id]||globalThis.HushAssets?.[id];
      if(url){
        const img=document.createElement('img');img.src=url;img.alt='';row.append(img);
      }
      row.append(HushWorld.species[id].name);list.append(row);
    }
    $('aside').hidden=false;paint();
  }
  $('#dismiss').onclick=()=>{deselect();paint()};
  $('#pin').onclick=()=>pin(selection);
  function pin(p) {
    deselect();trail.pin=p;record();measure();paint();
  }
  const hitAt=(x,y)=>hits.findLast(h=>Math.hypot(h.x-x,h.y-y)<19);
  function onLand(p) {
    return Object.values(trail.islands).some(([x,y,r])=>Math.hypot(p.x-x,p.y-y)<r);
  }
  function place(x,y,direct=false) {
    const hit=hitAt(x,y);
    if(hit && hit.p===trail.pin)return pin(null);
    const q=hit?.p||worldAt(x,y),p={x:q.x,y:q.y};
    if(!direct && known(x,y) && !onLand(p) && (!hit||hit.p===game.world().state.boat))return inspect(p);
    pin(p);
  }
  cv.onpointerdown=e=>{
    if(e.button!==0)return;
    const [x,y]=pos(e);drag={x,y,cx:camera.x,cy:camera.y};cv.setPointerCapture(e.pointerId);tip.hidden=true;
  };
  cv.onpointermove=e=>{
    const [x,y]=pos(e);
    if(drag){
      if(Math.hypot(x-drag.x,y-drag.y)>4)drag.pan=true;
      if(drag.pan){
        cv.classList.add('drag');camera.x=drag.cx-(x-drag.x)/camera.scale;camera.y=drag.cy-(y-drag.y)/camera.scale;schedule();
      }
      return;
    }
    const hit=hitAt(x,y),q=worldAt(x,y),w=game.world(),s=w.state;
    let label='Uncharted water',tone='';
    if(known(x,y)&&onLand(q))label='Island';
    else if(known(x,y)){
      const id=w.biomeAt(q.x,q.y),far=Math.hypot(q.x,q.y);
      const level=Math.round(HushWorld.dangerAt(id,far));
      label=HushWorld.biomes[id].name+' · Lv '+level;
      tone=level>=s.level+6?'danger':level>=s.level+3?'warn':'';
    }
    tip.textContent=(hit?.name||label)+'　'+Math.round(dist(s.boat,hit?.p||q))+' m';
    tip.dataset.tone=tone;tip.hidden=false;cv.style.cursor=hit||known(x,y)?'pointer':'crosshair';
    tip.style.left=clamp(x+17,8,camera.width-tip.offsetWidth-8)+'px';
    tip.style.top=(y>camera.height-63?y-44:y+19)+'px';
  };
  cv.onpointerleave=()=>{tip.hidden=true};
  cv.onlostpointercapture=()=>{drag=null;cv.classList.remove('drag')};
  cv.onpointerup=e=>{
    if(drag&&!drag.pan&&e.button===0)place(...pos(e),e.shiftKey);
    drag=null;cv.classList.remove('drag');
  };
  cv.oncontextmenu=e=>{e.preventDefault();pin(null)};
  cv.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||drag)return;
    e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?35:e.deltaMode===2?300:1)*.002,-.6,.6)),...pos(e));
  },{passive:false});
  for(const id of Object.keys(layers)){
    const button=$('#layer-'+id);
    button.setAttribute('aria-pressed',layers[id]);
    button.onclick=()=>{layers[id]=!layers[id];button.setAttribute('aria-pressed',layers[id]);paint()};
  }
  $('#clear').onclick=()=>pin(null);
  $('#resume').onclick=hide;$('#local').onclick=center;
  $('#wide').onclick=()=>{deselect();Object.assign(camera,fit);paint()};
  $('#plus').onclick=()=>zoom(1.4);$('#minus').onclick=()=>zoom(1/1.4);
  window.addEventListener('resize',()=>{if(dialog.open){measure();paint()}});
  function hide(){deselect();dialog.close();game.reset();drag=null}
  function show(){
    if(dialog.open)return hide();
    if(game.blocked())return;
    game.reset();
    const w=game.world(),s=w.state;
    route(w,true);dialog.showModal();cv.focus();measure();
    $('header div').textContent=s.sea.name;
    $('h2').textContent=HushWorld.biomes[s.biome].name;
    passage();center();
  }
  station.onclick=show;
  dialog.oncancel=e=>{e.preventDefault();hide()};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'&&selection){e.preventDefault();deselect();paint();return}
    if(e.key==='Escape'||e.code==='KeyM'){e.preventDefault();if(!e.repeat)hide();return}
    if(e.key==='+'||e.key==='=')zoom(1.4);
    else if(e.key==='-')zoom(1/1.4);
    else if(e.key==='Home')center();
    else if(e.key==='Delete'||e.key==='Backspace')pin(null);
    else if(e.key==='Enter'&&e.target===cv)place(camera.width/2,camera.height/2);
    else if(e.key.startsWith('Arrow')){
      camera.x+=((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*80/camera.scale;
      camera.y+=((e.key==='ArrowDown')-(e.key==='ArrowUp'))*80/camera.scale;schedule();
    }else return;
    e.preventDefault();
  };
  return {show,open:()=>dialog.open,charge(){if(trail){trail.charge=1;record()}},
    waypoint:()=>trail?.pin,
    update(){const w=game.world();route(w);station.hidden=!!game.blocked()||!!w.state.sinking||!!w.state.haul}
  };
};
