// Breach timing and scoring. The voyage owns the target and applies landing or escape effects.
(() => {
  'use strict';
  function create({state, species, entities, rig, perks, tackle, huntLuck, distance, inFrenzy, random, clamp,
                   signal, rouse, stopSprint, bolt, land, RADIANT_BEATS, pairBonus}) {
    // Both input and the real 3D body read this same waterline-to-waterline interval.
    function reelPlan(target, rod = state.equippedRod) {
      const data = species[target.species];
      const level = target.level || data.level || 1;
      const gap = Math.max(0, level - state.level);
      const alpha = target.age === "alpha", legend = Boolean(data.legend), giant = data.rarity === "Colossal";
      const under = Math.max(0, data.requiredRod - rod);
      // How hard it is, as one number: a point a level over the player, two for an alpha or a colossus, three for a
      // legend, one for a rare one or a marked one, two for every rod rank short.
      const score = Math.max(0, Math.min(12, gap) + (alpha ? 2 : 0) + (legend ? 3 : giant ? 2 : data.rare ? 1 : 0) + (target.mark ? 1 : 0) + 2 * under -
        (data.rare&&["deep","relic-lanternwidow-rod"].includes(state.worn.rod)?2:0));
      // The ladder (owner's rule): small fry 1 to 3 beats; above the player 4, 5, then 6. Over five levels above, every
      // beat must be clean; over ten the rhythm breaks up and tightens; over fifteen this rod cannot hold it at all.
      const below = state.level - level;
      let beats = gap > 5 ? 6 : gap >= 3 ? 5 : gap >= 1 ? 4 : below >= 3 ? 1 : below >= 1 ? 2 : 3;
      if (gap < 1 && (alpha || legend || giant || data.rare || under)) beats = Math.min(6, beats + 1 + (legend ? 1 : 0));
      if (target.radiant) beats = Math.max(beats, RADIANT_BEATS);
      const surface = target.species === "lilyray" || target.size >= 82 || data.size >= 92 || giant ||
        ["crab","star","slug","clam","urchin","jelly","nautilus","ray"].includes(data.plan) || ["crab","shell","ray"].includes(data.motion);
      const simple = !surface && !legend && !target.radiant && ((state.catches < 3 && level <= 6) || (level <= 4 && !alpha && !data.rare));
      const challenge = simple ? 0 : clamp(Math.floor(level / 5) + (alpha || data.rare ? 1 : 0), 0, 6);
      if (below < 3 && challenge >= 2) beats = Math.max(beats, challenge >= 5 ? 5 : 4);
      const hard = gap > 10;
      const interval=clamp(2.14-score*.052-challenge*.055,1.55,2.14)*(hard?.82:1);
      const window=simple ? .8 : clamp(.68-score*.027-challenge*.04,.38,.68)*(hard?.86:1);
      let need = gap > 5 ? beats : Math.max(1, beats - 1);
      // The first three fish of a voyage are for learning the leaps: never more than three, and two will land it.
      if (simple) { beats = Math.min(beats, 3); need = Math.min(need, 2); }
      return {gap,under,score,beats,interval,window,need,hard,simple,surface,challenge,blocked:gap>15};
    }
    const reelNote=(r,stage,more={})=>signal("reel","",{stage,id:r.id,species:r.species,beat:r.beat,beats:r.beats,x:r.x,y:r.y,...more});
    function startReel(target,quality,rod) {
      const data=species[target.species],line=state.line,b=state.boat,kit=tackle(),id=kit.rod.id;
      const plan=reelPlan(target,rod);
      const lucky=(rig().luck+perks().luck+huntLuck(target))*.5;
      const timing=kit.rod.ease+state.work.grip*.04+perks().reel*.32;
      const related=id==="glass"&&["reef","kelp"].includes(state.biome) ||
        ["rod-sailspear","relic-stormroc-rod"].includes(id)&&distance(b,target)>300;
      const help=timing+lucky+quality*.03+(line.bait===data.bait?.05:0)+(inFrenzy(target)?.05:0);
      let window=Math.min(1.06,plan.window*(1+help)*(related?1.25:1));
      // Body and habitat define a repeatable rhythm. Feints delay a real pull without adding a scoring beat.
      const coil = data.motion === "coil" || ["mooneel","ribbonscale"].includes(target.species);
      const hunter = ["hunter","apex","ambusher"].includes(data.role);
      const pattern = plan.simple ? ["leap"] :
        plan.surface ? (hunter ? ["run","dive","run"] : ["run","dive","dive","run"]) :
        coil ? ["leap","run","leap","dive"] : hunter ? ["leap","run","dive"] :
        plan.challenge >= 2 ? ["leap","run","dive","leap"] : ["leap","run","leap"];
      const first=1.65, times=[first], moves=[pattern[0]], feints=[];
      const trick = plan.challenge >= 2 && plan.beats >= 3 && (coil || data.legend || random() < .25 + .09*plan.challenge)
        ? 1 + Math.floor(random()*(plan.beats-1)) : -1;
      for(let i=1;i<plan.beats;i++){
        const pace = plan.simple ? 1 : coil ? (i%2 ? .6 : 1.16) :
          hunter ? (i===plan.beats-1 ? 1.28 : .84) : plan.surface ? 1.1 : plan.hard ? .76+random()*.52 : 1;
        const peak=times[i-1]+Math.max(.94,plan.interval*pace);
        if(i===trick) feints[i]=peak;
        times.push(peak+(i===trick?1.18:0));
        const rush = hunter && plan.challenge >= 2 && plan.beats >= 3 && i===plan.beats-1;
        moves.push(rush ? "rush" : pattern[i%pattern.length]);
      }
      for(let i=1;i<times.length;i++)window=Math.min(window,(times[i]-times[i-1])*.78);
      rouse(target);
      stopSprint();
      b.vx=b.vy=0;
      line.phase="towing"; line.quality=quality;
      const duration=times[times.length-1]+window/2+1.5;
      state.reel={...plan,id:target.id,species:target.species,name:data.name,size:target.size,level:target.level||1,
        x:target.x,y:target.y,angle:target.angle||0,time:0,first,times,moves,feints,window,quality,duration,beat:0,hits:[],
        clean:0,gold:0,armed:false,tension:0,feedbackAt:-2,guard:false};
      reelNote(state.reel,"start",{name:data.name,seconds:duration,window});
      return true;
    }
    function gradeReel(r,grade) {
      r.hits.push(grade);
      r.feedbackAt=r.time;
      if(grade!=="miss") r.clean++;
      if(grade==="perfect") {
        r.gold++;
        if(!r.guard && ["rod-drowncoil","relic-mirrorkoi-rod"].includes(state.worn.rod)){
          r.guard=true; r.need--;
        }
      }
      r.armed=false;
      reelNote(r,"hit",{grade,clean:r.clean,need:r.need});
      return grade;
    }
    function reel() {
      const r=state.reel;
      if(!r || r.hits.length!==r.beat)return false;
      const off=r.time-r.times[r.beat];
      const fake=r.feints[r.beat];
      if(fake && Math.abs(r.time-fake)<.34) return gradeReel(r,"miss");
      if(off < -r.window/2-.32)return false;
      return gradeReel(r,Math.abs(off)>r.window/2?"miss":Math.abs(off)<=r.window*.18?"perfect":"good");
    }
    function maintainReel(dt) {
      const r=state.reel,target=entities.get(r.id);
      if(!target||!state.line)return bolt("The fish has gone under.");
      r.time+=dt;
      const off=r.time-r.times[r.beat];
      r.tension=clamp(1-Math.abs(off)*1.4,0,1);
      if(off>=-r.window/2&&!r.armed&&r.hits.length===r.beat){
        r.armed=true;reelNote(r,"cue");
      }
      if(off>r.window/2){
        if(r.hits.length===r.beat)gradeReel(r,"miss");
        if(r.beat<r.beats-1)r.beat++;
      }
      if(r.time<r.duration)return;
      const landed=r.clean>=r.need;
      reelNote(r,"end",{landed,hits:[...r.hits]});
      if(!landed)return bolt(r.need>=r.beats?"It got away · this one needs every beat":"It got away");
      const id=state.worn.rod, bait=state.line.bait, flawless=r.clean===r.beats;
      if(bait!=="none"&&((r.gold&&["trade","relic-kunwhale-rod"].includes(id))||(r.gold>=2&&id==="rod-tassel")))state.bait[bait]++;
      const gift=id==="rod-tassel"&&r.gold>=2?"fiber":flawless&&pairBonus()?"scale":null;
      const premium=id==="wire"&&flawless&&r.gold>=2?.5:id==="rod-keptone"?.1*r.gold:0;
      land(target,r.quality,false,{gift,bonus:Math.ceil((species[r.species].value||0)*premium)});
    }

    return {reelPlan, startReel, reel, maintainReel};
  }
  globalThis.HushBreach = {create};
})();
