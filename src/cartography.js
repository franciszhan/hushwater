// The voyage chart uses the world's biome sampler and the islands seen by this boat.
// Paint the fog at lower resolution than the ink so labels stay sharp on large screens.
globalThis.HushCartography = (() => {
  'use strict';
  const tau = Math.PI * 2;
  const waters = {
    shelf:[44,147,145], reef:[68,187,171], kelp:[52,121,96], shoal:[143,177,135],
    current:[43,102,146], trench:[40,58,97], mangrove:[94,128,68], ice:[148,196,216],
    volcano:[147,75,58], marsh:[127,152,87], canyon:[43,91,128]
  };
  // Tileable wash, in world coordinates so it moves with the chart.
  let texture;
  function wash() {
    if (texture) return texture;
    texture = new Float32Array(512*512);
    let seed = 917;
    for (let cells=4,amp=1;cells<=256;cells*=2,amp*=.62) {
      const knots=Float32Array.from({length:cells*cells},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5);
      for(let y=0;y<512;y++) {
        const v=y*cells/512, j=Math.floor(v), a=j*cells, b=(j+1)%cells*cells;
        const t=(v-j)**2*(3-2*(v-j));
        for(let x=0;x<512;x++) {
          const u=x*cells/512, i=Math.floor(u), k=(i+1)%cells;
          const f=(u-i)**2*(3-2*(u-i));
          texture[y*512+x]+=amp*((knots[a+i]*(1-f)+knots[a+k]*f)*(1-t)+(knots[b+i]*(1-f)+knots[b+k]*f)*t);
        }
      }
    }
    return texture;
  }
  const noise=(x,y)=>texture[((y&511)<<9)+(x&511)];
  function terrain(canvas,world,camera,points,radius,showGrounds,selection) {
    wash();
    const {x:cx,y:cy,scale,width,height}=camera;
    const w=canvas.width=Math.ceil(width/3), h=canvas.height=Math.ceil(height/3);
    const g=canvas.getContext('2d',{willReadFrequently:true});
    const sx=w/width*scale, sy=h/height*scale, r=Math.max(2,radius*sx);
    g.fillStyle='#000';g.fillRect(0,0,w,h);
    g.globalCompositeOperation='lighten';
    // A maximum of soft discs avoids a brighter patch when a player sails in circles.
    const stamp=document.createElement('canvas');
    stamp.width=stamp.height=Math.ceil(2*r);
    const brush=stamp.getContext('2d'), grad=brush.createRadialGradient(r,r,0,r,r,r);
    grad.addColorStop(0,'white');grad.addColorStop(1,'black');
    brush.fillStyle=grad;brush.fillRect(0,0,2*r,2*r);
    const used=new Set();
    for(const p of points) {
      const x=Math.round(w/2+(p.x-cx)*sx),y=Math.round(h/2+(p.y-cy)*sy);
      if(x< -r||y< -r||x>w+r||y>h+r)continue;
      const key=x+','+y;
      if(!used.has(key))g.drawImage(stamp,x-r,y-r);
      used.add(key);
    }
    const selected=selection && world.biomeAt(selection.x,selection.y);
    const zones=new Uint8Array(w*h), ids=Object.keys(waters);
    const image=g.getImageData(0,0,w,h), pixels=image.data, known=new Uint8Array(w*h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++) {
      const at=j*w+i, k=at*4, x=cx+(i+.5-w/2)/sx, y=cy+(j+.5-h/2)/sy;
      const n=noise(x*.11,y*.11), detail=noise(x*.49,y*.49), fine=noise(x*1.8,y*1.8);
      const explored=pixels[k]/255;
      const edge=explored+Math.min(1,explored*5)*(.21*n+.09*detail);
      const a=Math.max(0,Math.min(1,(edge-.07)*5.8,explored*9));
      const billow=16*n+7*detail+6*fine+Math.max(0,edge)*33;
      const fog=[11+billow*.65,30+billow,44+billow*1.18];
      const tint=detail*15+fine*8+n*19;
      // Do not query terrain behind the veil, even at the widest zoom.
      const biome=a?world.biomeAt(x,y):null;
      const sea=waters[biome]||fog;
      if(a>.56)zones[at]=ids.indexOf(biome)+1;
      known[at]=a>.56;
      for(let c=0;c<3;c++)pixels[k+c]=fog[c]*(1-a)+(sea[c]+tint)*a;
    }
    g.putImageData(image,0,0);
    // Soft shorelines between habitats. The same-biome patch under the click
    // brightens together, so a species preview reads as an area, not a spawn pin.
    if(showGrounds || selected){
      const border=document.createElement('canvas');
      border.width=w;border.height=h;
      const ctx=border.getContext('2d'), ink=ctx.createImageData(w,h);
      const region=new Uint8Array(w*h);
      if(selected) {
        const center=Math.floor(h/2+(selection.y-cy)*sy)*w+Math.floor(w/2+(selection.x-cx)*sx);
        const code=ids.indexOf(selected)+1, queue=[];
        if(zones[center]===code && Math.abs(selection.x-cx)*sx<w/2){region[center]=1;queue.push(center)}
        while(queue.length){
          const at=queue.pop();
          for(const near of [at-1,at+1,at-w,at+w]){
            if(zones[near]!==code||region[near]||Math.abs(near%w-at%w)>1)continue;
            region[near]=1;queue.push(near);
          }
        }
      }
      for(let at=0;at<zones.length;at++){
        const zone=zones[at];if(!zone)continue;
        const lit=region[at], k=at*4;
        const boundary=at%w && zones[at-1] && zones[at-1]!==zone || zones[at-w] && zones[at-w]!==zone;
        const edge=lit && (!region[at-1]||!region[at+1]||!region[at-w]||!region[at+w]);
        ink.data[k]=lit?255:170;ink.data[k+1]=lit?231:252;ink.data[k+2]=lit?152:224;
        ink.data[k+3]=edge?245:lit?61:boundary&&showGrounds?154:0;
      }
      ctx.putImageData(ink,0,0);
      g.filter='blur(1.6px)';g.drawImage(border,0,0);g.filter='none';
      g.globalAlpha=.28;g.drawImage(border,0,0);g.globalAlpha=1;
    }
    return (x,y)=>Boolean(known[Math.floor(y*h/height)*w+Math.floor(x*w/width)]);
  }
  function island(g,x,y,r,angle,variant) {
    if(r<1)return;
    g.save();g.translate(x,y);g.rotate(angle||0);g.scale(1,.82);
    const path=new Path2D();
    for(let i=0;i<40;i++){
      const a=i*tau/40, len=r*(1+.11*Math.cos(3*a+variant)+.09*Math.sin(5*a+angle)+.055*Math.cos(9*a));
      path.lineTo(len*Math.cos(a),len*Math.sin(a));
    }
    path.closePath();
    g.lineJoin='round';
    for(const [width,color] of [[r*.84,'#80edce39'],[r*.44,'#9bf6df59'],[2,'#fff5bd']]){
      g.strokeStyle=color;g.lineWidth=width;g.stroke(path);
    }
    g.fillStyle='#e3c98b';g.fill(path);
    if(r>4) {
      g.scale(.83,.84);g.fillStyle='#536e50';g.fill(path);
      g.translate(-r*.05,-r*.12);g.scale(.95,.91);g.fillStyle='#91ad69';g.fill(path);
      g.translate(-r*.1,-r*.13);g.scale(.74,.65);g.fillStyle='#b5c77c';g.fill(path);
    }
    g.restore();
  }
  function compass(g,x,y,r) {
    g.save();g.translate(x,y);g.strokeStyle='#e4d1a487';g.lineWidth=1;
    for(const size of [.63,.72]){g.beginPath();g.arc(0,0,r*size,0,tau);g.stroke()}
    for(let i=0;i<32;i++){
      g.rotate(tau/32);
      if(i%4){g.beginPath();g.moveTo(0,-r*.72);g.lineTo(0,-r*.78);g.stroke();continue}
      const d=i%8?.54:.92;
      for(const dir of [-1,1]){
        g.fillStyle=dir<0?'#d9c38c':'#526269';
        g.beginPath();g.moveTo(0,-r*d);g.lineTo(r*.11*dir,-r*.1);g.lineTo(0,0);g.fill();
      }
    }
    g.fillStyle='#ffdf94';g.beginPath();g.arc(0,0,3,0,tau);g.fill();
    g.textAlign='center';g.font='bold 13px Georgia,serif';g.fillText('N',0,-r-2);g.restore();
  }
  return {waters,terrain,island,compass,reach:820};
})();
