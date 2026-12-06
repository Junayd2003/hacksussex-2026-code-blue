// Heights are measured up from the street. Each chunk loops only inside its district.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BlueCourse = factory();
})(globalThis, function () {
  const stages = [
    { id:'rainline', title:['레인라인 07','Rainline 07'], city:['네온 구시가지','Neon Old Town'], accent:'#75c4ff', warm:'#eb96fa', triage:'pulse', length:3000, legs:[['야시장','Night Market'],['고가 순환선','Skyway Loop'],['동부 구조항','East Medport']], pace:260,
      plan:[[70,195,145,195,'cable'],[80,215,155,175,'drone'],[68,235,146,215,'turret']] },
    { id:'kitsune', title:['키츠네 급행선','Kitsune Express'], city:['네오 교토','Neo Kyoto'], accent:'#ff9bcf', warm:'#ffc77a', triage:'maze', length:3200, legs:[['도리이 거리','Torii Street'],['자기부상선','Maglev Line'],['여우역','Kitsune Station']], pace:275,
      plan:[[78,185,153,248,'gate'],[68,160,142,235,'drone'],[78,195,160,195,'turret'],[74,250,151,170,'gate'],[85,160,160,258,'traffic']] },
    { id:'jade', title:['비취 수로','Jade Spillway'], city:['충칭 수로 지구','Chongqing Canals'], accent:'#b994ff', warm:'#ffbd6a', triage:'circuit', length:3400, legs:[['등불 부두','Lantern Quay'],['비취 수문','Jade Locks'],['상층 선착장','Upper Docks']], pace:252,
      plan:[[67,160,140,190,'traffic'],[80,180,155,240,'press'],[70,240,148,163,'drone'],[85,180,160,230,'gate'],[79,210,150,210,'turret']] },
    { id:'solstice', title:['솔스티스 아레나','Solstice Arena'], city:['궤도 방송 경기장','Orbital Broadcast Arena'], accent:'#ff8799', warm:'#ff7994', triage:'pulse', length:3600, legs:[['예선 게이트','Qualifier Gate'],['중앙 관중석','Grandstand'],['황혼 출구','Solstice Exit']], pace:285,
      plan:[[78,170,154,172,'turret'],[80,185,160,235,'press'],[70,165,145,250,'drone'],[80,235,159,185,'gate'],[72,170,148,220,'turret'],[85,180,158,190,'traffic']] }
  ];
  const FLOOR=365, METRES_PER_PIXEL=.0675;
  class Course {
    constructor(stage, random=Math.random) {
      this.stage=stage;this.random=random;this.lastPlan=-1;
      this.scroll=0;
      this.segment=0;
      this.clock=0;
      this.nextX=265;
      this.platforms=[];
      this.pickups=[];
      this.hazards=[];
      this.shots=[];
      this.effects=[];
      this.dustIndex=0;
      this.fill();
    }
    fill(overclock=false) {
      if(this.manual)return; // the tutorial places its own content
      const recipe=stages[this.stage].plan;
      while(this.nextX<this.scroll+1060) {
        const i=this.segment++, x=this.nextX-this.scroll;
        const leg=Math.min(2,Math.floor(this.nextX*METRES_PER_PIXEL/stages[this.stage].length*3));
        // Random every run: pick a pattern (never the same twice in a row) and vary its sizes within safe limits.
        const R=this.random;let pick=Math.floor(R()*recipe.length);if(pick===this.lastPlan&&recipe.length>1)pick=(pick+1+Math.floor(R()*(recipe.length-1)))%recipe.length;this.lastPlan=pick;
        const base=recipe[pick],type=base[4],vary=(v,f)=>Math.round(v*(1-f+R()*2*f));
        const low=Math.max(62,Math.min(90,base[0]+Math.round((R()-.5)*16))),lw=vary(base[1],.15),high=Math.max(138,Math.min(168,base[2]+Math.round((R()-.5)*20))),hw=vary(base[3],.15);
        const topX=x+lw+28;
        const platform={x:topX,y:FLOOR-high,w:hw,high:true,restY:FLOOR-high,phase:R()*6.28};
        // Scrap Bomb aftermath: no platforms or obstacles spawn while the hold lasts (coins still do).
        const held=this.hold>0;
        if(this.stage===1)platform.rail=true;
        if(this.stage===2)platform.lift=true;
        if(this.stage===3){platform.fragile=true;platform.fuse=null;platform.off=0;}
        if(!held)this.platforms.push({x,y:FLOOR-low,w:lw,high:false},platform);
        const sky=type==='drone', mounted=sky||type==='turret';
        const h={type,x:topX+65,y:sky?FLOOR-high-37:FLOOR-37,w:sky?56:type==='traffic'?86:38,h:sky?29:37,
          hit:false,mode:mounted?'idle':'',clock:0,aimY:FLOOR-24,phase:R()*6.28};
        if(type==='traffic') h.pending=true;
        if(type==='gate') {h.y=FLOOR-high-52;h.h=52;}
        if(type==='press') {h.y=FLOOR-107;h.h=90;}
        if(!held&&!this.inClearZone(h.x,h.x+h.w))this.hazards.push(h);
        // A low barrier under the upper route asks for a hop on the street.
        if(!held && type!=='cable' && R()<.5 && !overclock && !this.inClearZone(x+lw-15,x+lw+18))this.hazards.push({type:'cable',x:x+lw-15,y:FLOOR-30,w:33,h:30,hit:false,secondary:true});
        // Street lines invite a steady run. Raised arcs lead onto the upper route.
        const arched=R()<.34,lineCoins=4+Math.floor(R()*3);
        for(let k=0;k<lineCoins;k++){
          const arc=arched?Math.sin(k*Math.PI/4)*(68+leg*9):0;
          this.addCoin(x+k*37,FLOOR-29-arc);
        }
        if(!held)for(let k=0;k<3;k++)this.pickups.push({kind:'coin',x:topX+20+k*38,y:FLOOR-high-25});
        const spacing=lw+hw+100+Math.floor(R()*56);
        this.nextX+=overclock?Math.round(spacing*1.2):spacing;
      }
    }
    spark(x,y,color,count=10) {
      for(let k=0;k<count;k++){
        const a=(k+.3)*2.39996;
        this.effects.push({x,y,vx:Math.cos(a)*(34+k*5),vy:Math.sin(a)*65-30,ttl:.35+k*.014,color});
      }
    }
    // Slide dust (team animation): puffs kicked up behind the runner; variation uses its own sequence.
    kickDust(x,y,speed) {
      const n=this.dustIndex++;
      const life=.30+(n*7%13)*.013;
      this.effects.push({kind:'dust',x,y,ttl:life,life,variant:n%3,vx:-26-speed*.12-(n*17%36),vy:-26-(n*13%51)});
    }
    // Coin deadzone: never closer than 44 px above the ground, and never inside an obstacle (12 px margin).
    addCoin(x,y) {
      y=Math.min(y,FLOOR-44);
      if(this.hazards.some(h=>x>h.x-12&&x<h.x+h.w+12&&y>h.y-12&&y<h.y+h.h+12))return false;
      this.pickups.push({kind:'coin',x,y});return true;
    }
    addBonusCoin(x) {
      if(this.pickups.some(p=>p.kind==='coin'&&!p.taken&&Math.abs(p.x-x)<30))return;
      this.addCoin(x,FLOOR-44);
    }
    // Spaces kept free of new obstacles (door buffers, patients, boosts), set by the run every frame in screen x.
    inClearZone(a,b) { return (this.zones||[]).some(([z0,z1])=>b>z0&&a<z1); }
    railTravel(p,time,dt) {return 34*(Math.sin((time+dt)*1.55+p.phase)-Math.sin(time*1.55+p.phase));}
    move(travel,dt,overclock=false) {
      const previous=this.clock;
      this.clock+=dt;
      this.scroll+=travel;
      for(const p of this.platforms){
        if(p.rail)p.x+=this.railTravel(p,previous,dt);
        if(p.lift)p.y=p.restY+22*Math.sin(this.clock*1.4+p.phase);
        if(p.fragile && p.fuse!==null){
          p.fuse-=dt;if(p.fuse<=0){p.fuse=null;p.off=2;this.spark(p.x+p.w/2,p.y,'#ffb478',8);}
        } else if(p.off>0)p.off=Math.max(0,p.off-dt);
      }
      for(const list of [this.platforms,this.pickups,this.hazards,this.shots])for(const obj of list)obj.x-=travel;
      this.platforms=this.platforms.filter(p=>p.x+p.w>-80);
      this.pickups=this.pickups.filter(p=>!p.taken&&p.x>-50);
      this.hazards=this.hazards.filter(h=>h.x+h.w>-100&&!(h.type==='traffic'&&h.x>1250));
      this.effects=this.effects.filter(e=>e.ttl>0);
      for(const e of this.effects){const dust=e.kind==='dust';e.x+=e.vx*dt-travel*(dust?.78:.22);e.y+=e.vy*dt;e.vy+=(dust?45:135)*dt;e.ttl-=dt;}
      this.fill(overclock);
    }
    threats(run,dt,atPatient) {
      const p=run.player;
      for(const h of this.hazards){
        if(h.pending){
          if(h.x-p.x>run.sight)continue;
          h.pending=false;h.x=-92;
        }
        if(h.type==='traffic'){
          h.x+=360*dt;
        }
        if(h.type==='press')h.y=FLOOR-140+53*Math.sin(this.clock*2.4+h.phase);
        if(h.type==='gate')h.open=(this.clock+h.phase)%2.7<.8;
        if(h.type==='drone')h.y=FLOOR-192+18*Math.sin(this.clock*2.8+h.phase);
        if(h.mode==='idle' && !atPatient && h.x-p.x<run.sight && h.x-p.x>135){
          h.mode='warn';h.clock=.95;h.aimY=p.y-25;run.notify('warning');
        }
        if(h.mode==='warn'){
          h.clock-=dt;
          if(atPatient || h.x<p.x+28){h.mode='spent';continue;}
          if(h.clock<=0){
            const sx=h.x-5, sy=h.y+h.h*.48,dx=p.x-sx,dy=h.aimY-sy;
            const magnitude=Math.max(1,Math.hypot(dx,dy));
            this.shots.push({x:sx,y:sy,vx:dx/magnitude*360,vy:dy/magnitude*360,ttl:2.6});
            this.spark(sx,sy,'#ffd8a3',8);h.mode='spent';run.notify('shot');
          }
        }
        if(!h.hit && !h.open && run.touches(h)){
          h.hit=true;if(run.dashTime<=0)run.impact();
        }
      }
      for(const s of this.shots){
        s.x+=s.vx*dt;s.y+=s.vy*dt;s.ttl-=dt;
        if(!atPatient && Math.hypot(s.x-p.x,s.y-(p.y-(run.sliding>0?9:24)))<(run.sliding>0?12:23)){
          s.ttl=0;if(run.dashTime<=0)run.impact(true);
        }
      }
      this.shots=this.shots.filter(s=>s.ttl>0&&s.x>-50);
    }
  }
  return {stages,Course,METRES_PER_PIXEL};
});
