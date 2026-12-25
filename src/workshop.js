// Dock close-ups. The scene is rendered on demand and released when the bench closes.
(() => {
  const H=globalThis.HushWorld,T=globalThis.THREE;
  const fmt=n=>Number(n.toFixed(2)), pct=n=>Math.round(n*100)+'%';
  const cap=k=>k.charAt(0).toUpperCase()+k.slice(1);
  const label=k=>k==='credits'?'crowns':H.materials[k]?.name||H.species[k]?.name||k;
  function preview(canvas,gun) {
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    const scene=new T.Scene(),model=new T.Group(),eye=new T.PerspectiveCamera(32,1,.1,100);
    scene.add(model,new T.HemisphereLight(0xfff0d9,0x8cb5c3,1.9));
    for(const [x,y,z,color,power] of [[-4,7,5,0xffddab,3],[2,3,-5,0x93f3ff,4]]){
      const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
    }
    const bronze=0xbd8138,rim=0xffd184,iron=0x29424b,wood=0x93482a,dark=0x10232b;
    function mesh(geo,c,x,y,z,metal=.32) {
      const o=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,metalness:metal,roughness:.39,flatShading:true}));
      o.position.set(x,y,z);model.add(o);return o;
    }
    function tube(x,y,z,a,b,len,c,axle=false){
      const o=mesh(new T.CylinderGeometry(a,b,len,32),c,x,y,z);
      if(axle)o.rotation.x=Math.PI/2;else o.rotation.z=-Math.PI/2;
      return o;
    }
    function ring(x,y,z,r,w,c){
      const o=mesh(new T.TorusGeometry(r,w,10,40),c,x,y,z);
      o.rotation.y=Math.PI/2;return o;
    }
    let yaw=gun?.48:.14,tilt=gun?.28:-.16,drag=null;
    function draw(){
      const width=canvas.clientWidth||540,height=canvas.clientHeight||330;
      renderer.setSize(width*Math.min(devicePixelRatio,2),height*Math.min(devicePixelRatio,2),false);
      eye.aspect=width/height;
      eye.position.set(0,0,Math.max(gun?7.3:5.7,11.4/eye.aspect));
      eye.updateProjectionMatrix();
      model.rotation.set(tilt,-yaw,gun?0:.14,'YXZ');
      renderer.render(scene,eye);
    }
    function clear(){
      for(const m of model.children){m.geometry.dispose();m.material.dispose()}
      model.clear();
    }
    function change(item,slots,focus){
      clear();
      if(gun){
        const barrel=focus==='barrel'?rim:slots.barrel?bronze:iron;
        const lock=focus==='breech'?rim:slots.breech?0x7ebcaf:bronze;
        const len=slots.barrel==='long'?3.85:3.4,tip=len-1.32;
        for(const side of [-1,1]){
          mesh(new T.BoxGeometry(3.12,.52,.19),wood,-.23,-.33,side*.57,.06);
          for(const x of [-1.38,-.75,.23,1.02])tube(x,-.31,side*.68,.065,.065,.07,bronze,true);
          for(const x of [-1.14,.75]){
            tube(x,-.69,side*.73,.4,.4,.23,wood,true);
            tube(x,-.69,side*.73,.43,.43,.13,iron,true);
            tube(x,-.69,side*.865,.13,.13,.1,rim,true);
          }
        }
        tube(-1.32+len/2,.24,0,.32,.55,len,barrel);
        mesh(new T.SphereGeometry(.53,28,18),iron,-1.34,.24,0);
        tube(-1.9,.24,0,.14,.22,.34,lock);
        for(const x of [-1.32,-1.12,-.35,.33,tip-.27,tip-.08]){
          const r=.55-(x+1.32)/len*.23;
          tube(x,.24,0,r+.04,r+.04,.1,x<-.5?lock:bronze);
          ring(x,.24,0,r+.04,.019,rim);
        }
        tube(tip,.24,0,.28,.28,.024,0x080f17);
        ring(tip+.015,.24,0,.32,.052,bronze);
        tube(-.08,.17,0,.17,.17,1.56,bronze,true);
        mesh(new T.BoxGeometry(.44,.13,.22),lock,-1.15,.81,0);
        if(slots.breech)for(let i=0;i<7;i++)ring(-2+i*.055,.24,0,.21,.025,lock);
        const count=slots.shot==='fan'?3:1;
        for(let i=0;i<count;i++)mesh(new T.SphereGeometry(count===1?.27:.16,20,14),focus==='shot'?rim:dark,1.68+i*.29,-.79,.54-i*.22);
      }else{
        const c=item.look?.color||0xba7e45,trim=item.look?.accent||rim;
        tube(0,0,0,.022,.073,5.2,c);
        tube(-2.03,0,0,.095,.12,1.13,wood);
        for(let i=0;i<18;i++)ring(-2.55+i*.059,0,0,.112-i*.001,.014,i%5?iron:trim);
        for(let i=0;i<6;i++){
          const x=-1.45+i*.8;
          tube(x,0,0,.075-i*.007,.075-i*.007,.1,trim);
          ring(x,.133-i*.01,0,.072-i*.006,.013,bronze);
        }
        tube(-1.45,-.22,0,.26,.26,.19,iron,true);
        for(const side of [-1,1])tube(-1.45,-.22,side*.12,.29,.29,.05,trim,true);
        tube(-1.45,-.22,.18,.2,.2,.08,dark,true);
        tube(-1.32,-.25,.26,.05,.05,.19,bronze,true);
        tube(.54,.115,0,.006,.006,4.05,0xffedd0);
      }
      draw();
    }
    canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
    canvas.onpointermove=e=>{
      if(!drag)return;
      yaw+=(e.clientX-drag[0])*.012;tilt=Math.max(-.92,Math.min(.92,tilt+(e.clientY-drag[1])*.012));
      drag=[e.clientX,e.clientY];draw();
    };
    canvas.onlostpointercapture=()=>{drag=null};
    const observer=new ResizeObserver(draw);observer.observe(canvas);
    return {change,dispose(){observer.disconnect();clear();renderer.dispose();renderer.forceContextLoss()}};
  }
  function open(w,kind,refresh){
    const gun=kind==='gun', s=w.state, panel=document.createElement('dialog');
    const records=gun?H.parts:H.rodBook;
    const active=()=>gun?s.installed[tab]||'stock':s.worn.rod||'reed';
    let tab=gun?'barrel':'rods',selected=active();
    panel.className='hw-bench';
    panel.innerHTML='<header><span>Hushwater　/　'+(gun?'Gunsmith':'Rod & tackle')+'</span><b></b><button data-back>Back to yard　×</button></header>'+
      '<div class="bench-layout"><section><div class="bench-intro"></div><canvas aria-label="Drag to rotate the equipment"></canvas><div class="bench-inspect">Drag to rotate</div><div class="bench-detail"></div></section><aside><nav></nav><div class="bench-list"></div></aside></div>';
    document.body.append(panel);panel.showModal();
    const $=sel=>panel.querySelector(sel);
    const view=preview($('canvas'),gun);
    const close=()=>panel.close();
    panel.addEventListener('close',()=>{view.dispose();panel.remove();refresh()},{once:true});
    panel.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close()}};
    const action=(name,id,text,disabled=false)=>'<button class="bench-act" data-act="'+name+'" data-id="'+id+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
    const rows=map=>'<div class="bench-stats">'+map.map(([k,val,prev])=>'<span>'+k+'<strong>'+val+'</strong>'+(prev!=null&&prev!==val?'<small>from '+prev+'</small>':'')+'</span>').join('')+'</div>';
    const cost=values=>Object.entries(values).map(([k,n])=>n+' '+label(k)).join(' · ');
    const hasCost=values=>Object.entries(values).every(([k,n])=>(k==='credits'?s.credits:s.materials[k])>=n);
    const source=r=>r.merchant?'Wandering tinker':r.needs?'Trophy forge':r.boss?H.species[r.boss]?.name||r.rarity:'Yard';
    const owned=id=>gun?id==='stock'||s.hardware.includes(id):s.rodCase.includes(id)||s.relics.includes(id)||s.forged.includes(id);
    const stock={id:'stock',name:'Standard '+tab,text:'No fitting in this socket.'};
    function render(){
      $('header b').textContent=s.credits+' crowns';
      const tabs=gun?H.partSlots:['rods','work','sets'];
      $('nav').innerHTML=tabs.map((k,i)=>'<button data-tab="'+k+'" aria-pressed="'+(k===tab)+'">'+(gun?cap(k):['Rods','Slot crafts','Sets'][i])+'</button>').join('');
      const list=$('.bench-list'),top=list.scrollTop;
      const now=active();
      stock.name='Standard '+tab;
      const r=selected==='stock'?stock:records[selected];
      const all=Object.values(records).filter(x=>gun?x.slot===tab:!x.boss||owned(x.id));
      all.sort((a,b)=>Number(owned(b.id))-Number(owned(a.id))||(a.level||60)-(b.level||60));
      if(gun)all.unshift(stock);
      list.innerHTML=all.map(x=>'<button data-pick="'+x.id+'" aria-pressed="'+(x.id===selected)+'"><span>'+x.name+
        '<small>'+source(x)+(x.rarity?' · '+x.rarity:'')+'</small></span><em>'+(x.id===now?'Equipped':owned(x.id)?'Owned':x.level>s.level?'Lv '+x.level:x.price?x.price+' cr':x.needs?'Forge':'Drop')+'</em></button>').join('');
      let text=r.text, stats='',control='',extra='';
      if(gun){
        const slots={...s.installed};
        if(selected==='stock')delete slots[tab];else slots[tab]=selected;
        const valid=H.fitsGun(s.installed,r);
        const a=H.gunBuild(s),v=H.gunBuild(s,valid?slots:s.installed);
        const volley=x=>x.count+' × '+fmt(x.damage);
        stats=rows([['Volley',volley(v),volley(a)],['Reach',fmt(v.range),fmt(a.range)],['Reload',fmt(v.reload)+'s',fmt(a.reload)+'s'],['Blast',fmt(v.blast),fmt(a.blast)]]);
        extra=(v.auto?'Automatic':'Manual')+(v.pierce?' · Pierces':'')+' · Hull included, before angler and companion bonuses.';
        view.change(r,slots,tab);
        if(!valid)control='Remove '+(tab==='shot'?'the rifled barrel':'grapeshot')+' first.';
        else if(now===selected)control='Installed';
        else if(owned(selected))control=action('fitPart',selected==='stock'?tab:selected,selected==='stock'?'Remove fitting':'Fit '+r.name);
        else if(r.boss)control='Found in '+source(r)+' chests';
        else control=action('buyPart',selected,'Buy · '+r.price+' crowns',s.level<r.level||s.credits<r.price);
      }else{
        const a=w.tackle(),v=w.tackle(selected);
        stats=rows([['Reach',v.reach,a.reach],['Timing','+'+pct(v.ease),'+'+pct(a.ease)],['Luck','+'+pct(r.stats?.luck||0),'+'+pct(a.rod.stats?.luck||0)],['Strength',s.gear.rod]]);
        extra='Level '+s.level+' · Base reach '+v.base+' · Guides +'+s.work.guides*15+' · Grip +'+pct(s.work.grip*.04);
        if(v.set)extra+=' · Set active';
        if(r.stats?.pearl)text+=' Pearl chance +'+pct(r.stats.pearl)+'.';
        if(r.stats?.damage)text+=' Gun power +'+pct(r.stats.damage)+'.';
        view.change(r);
        if(now===selected)control='Equipped';
        else if(owned(selected))control=action('wear',selected,'Equip rod');
        else if(r.merchant)control='Find the wandering tinker · Lv '+r.level+' · '+r.price+' crowns';
        else if(r.needs){
          const f=H.forgeState(s).find(x=>x.id===selected);
          control=action('forge',selected,'Forge & equip',!f.can);
          extra='Lv '+r.level+' · '+cost({credits:r.needs.crowns,...r.needs.materials})+' · '+Object.entries(r.needs.trophies).map(([k,n])=>(s.trophies[k]||0)+'/'+n+' '+label(k)+' trophies').join(', ');
        }else control=action('buyRod',selected,'Buy & equip · '+r.price+' crowns',r.level>s.level||s.credits<r.price);
        if(tab==='work')list.innerHTML='<p>Craft once for the slot. Every rod you equip inherits these upgrades.</p>'+H.slotWork.map(job=>{
          const level=s.work[job.id],price=job.costs[level];
          return '<article><h3>'+job.name+' · '+level+'/3</h3>'+job.text+(price?'<p>'+cost(price)+'</p>'+action('craftSlot',job.id,'Craft',!hasCost(price)):'<p>Complete</p>')+'</article>';
        }).join('');
        if(tab==='sets')list.innerHTML='<p>Equip the pieces together. The effect is automatic.</p>'+H.sets.map(pair=>{
          const ready=H.hasSet(s,pair);
          return '<article><small>'+(ready?'Active':'From level '+pair.level)+'</small><h3>'+[H.boats.byId[pair.boat].name,H.rodBook[pair.rod].name,pair.pal&&H.species[pair.pal].name].filter(Boolean).join(' + ')+'</h3>'+pair.text+'</article>';
        }).join('');
      }
      list.scrollTop=top;
      $('.bench-intro').innerHTML='<small>'+(gun?H.gear.cannon.levels[s.gear.cannon-1].name+'　/　'+tab:source(r))+'</small><h2>'+r.name+'</h2>';
      $('.bench-detail').innerHTML='<p>'+text+'</p>'+stats+'<footer><span>'+extra+'</span>'+control+'</footer>';
    }
    panel.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      const d=b.dataset;
      if('back' in d)return close();
      if(d.tab){tab=d.tab;selected=active();$('.bench-list').scrollTop=0}
      else if(d.pick)selected=d.pick;
      else if(d.act)w.interact(d.act,d.id);
      render();
    };
    render();
  }
  globalThis.HushWorkshop={open};
})();
