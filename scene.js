// All responder portraits and outfits are sampled from the approved board.
window.BlueScene = (() => {
  const C = NeonCore, art = new Image(), street = new Image();
  art.src = 'assets/character-board.png'; street.src = 'assets/campaign-atlas.png';
  const machines=new Image(); machines.src='assets/machines.png';
  const machineFrames=new Map();
  const ready = img => img.complete && img.naturalWidth > 0;
  const sprites = new Map();
  // Team sprites (v2.4.0 delivery): pre-cut responders, the white response armour, and the two patients.
  const actors=new Image();actors.src='assets/responders.png';
  const armour=new Image();armour.src='assets/response-armour.png';
  const patients=new Image();patients.src='assets/patient-care.png';
  // Team helicarrier (black hover-ambulance): one steady body sprite (216 x 132). The four thrusters, the speed lines
  // and the touchdown dust are drawn live, so the body never changes shape. (x, y) is the top-centre of the hull.
  const heliImg=new Image();heliImg.src='assets/helicarrier.png';
  const HELI_SCALE=.55,HELI_W=216,HELI_H=132,NOZZLES=[[.2,.89],[.4,.9],[.6,.94],[.8,.88]];
  function drawShip(g,ship,t,scale=HELI_SCALE){
    if(!heliImg.naturalWidth)return;
    const w=HELI_W*scale,h=HELI_H*scale,left=ship.x-w/2,vx=ship.vx||0,dir=Math.sign(vx)||1,speed=Math.min(1,Math.abs(vx)/900),thrust=ship.thrust??.7;
    g.save();
    // Speed lines trailing behind when moving sideways.
    if(speed>.08){g.strokeStyle='rgba(205,240,255,'+(.32*speed)+')';g.lineWidth=Math.max(1,1.6*scale);g.lineCap='round';
      for(let k=0;k<5;k++){const ly=ship.y+h*(.18+k*.16),len=(28+((t*90+k*37)%40))*scale*(.5+speed),start=ship.x-dir*(w*.5+6*scale+((t*120+k*23)%18)*scale);
        g.beginPath();g.moveTo(start,ly);g.lineTo(start-dir*len,ly);g.stroke();}}
    // Dust kicked up when hovering close to the ground.
    if(ship.dust){const gy=C.FLOOR;g.fillStyle='rgba(190,180,170,.22)';
      for(let k=0;k<6;k++){const r=(8+((t*30+k*11)%16))*scale*1.6,dx=(k-2.5)*w*.22+Math.sin(t*3+k)*4;g.beginPath();g.ellipse(ship.x+dx,gy-r*.35,r,r*.45,0,0,Math.PI*2);g.fill();}}
    // Subtle life: a slow hover bob of a few pixels and a slight lean into the direction of travel (flames and hull move together).
    const bob=Math.sin(t*2.3)*2.4*scale/HELI_SCALE,lean=Math.max(-.09,Math.min(.09,vx*.00008)),cy=ship.y+h/2;
    g.save();g.translate(ship.x,cy+bob);g.rotate(lean);g.translate(-ship.x,-cy);
    // Four thruster flames under the hull: flicker, grow with thrust, and lean back against the direction of travel.
    g.globalCompositeOperation='lighter';
    for(const [i,[fx,fy]] of NOZZLES.entries()){
      const nx=left+w*fx,ny=ship.y+h*fy,flick=.78+.22*Math.sin(t*41+i*1.9)*Math.sin(t*23+i*2.7),len=(12+30*thrust)*scale*1.8*flick,wd=(7+3*thrust)*scale*1.6;
      g.save();g.translate(nx,ny);g.rotate(Math.max(-.9,Math.min(.9,vx*.0009)));
      const grad=g.createLinearGradient(0,0,0,len);grad.addColorStop(0,'rgba(255,255,255,.95)');grad.addColorStop(.22,'rgba(160,240,255,.9)');grad.addColorStop(.6,'rgba(40,150,255,.55)');grad.addColorStop(1,'rgba(40,120,255,0)');
      g.fillStyle=grad;g.shadowColor='#3cc8ff';g.shadowBlur=10*scale;
      g.beginPath();g.moveTo(-wd/2,0);g.quadraticCurveTo(-wd*.35,len*.55,0,len);g.quadraticCurveTo(wd*.35,len*.55,wd/2,0);g.closePath();g.fill();g.restore();
    }
    g.globalCompositeOperation='source-over';
    g.imageSmoothingEnabled=true;g.drawImage(heliImg,left,ship.y,w,h);
    // One blue rotating beacon on the roof: a glass dome whose light turns slowly, sweeping a soft beam.
    const k=scale/HELI_SCALE,bx=ship.x-w*.04,by=ship.y+h*.08,r=6.5*k,spin=t*3.2,face=Math.cos(spin),side=Math.sin(spin),glow=.3+.7*Math.max(0,face);
    g.fillStyle='#0c1118';g.beginPath();g.roundRect?g.roundRect(bx-r*1.35,by-r*.25,r*2.7,r*.75,r*.3):g.rect(bx-r*1.35,by-r*.25,r*2.7,r*.75);g.fill();
    g.globalCompositeOperation='lighter';
    // the sweeping beam, strongest when it points sideways
    const beam=Math.abs(side)*.28;if(beam>.02){const dir=Math.sign(side),len=70*k;const gb=g.createLinearGradient(bx,by,bx+dir*len,by);
      gb.addColorStop(0,'rgba(110,190,255,'+beam+')');gb.addColorStop(1,'rgba(60,150,255,0)');g.fillStyle=gb;
      g.beginPath();g.moveTo(bx,by-r*.8);g.lineTo(bx+dir*len,by-r*2.6);g.lineTo(bx+dir*len,by+r*1.4);g.closePath();g.fill();}
    // soft glow, rising as the light turns towards you
    const halo=g.createRadialGradient(bx,by-r*.5,0,bx,by-r*.5,r*4.5);halo.addColorStop(0,'rgba(120,200,255,'+(.55*glow)+')');halo.addColorStop(1,'rgba(40,130,255,0)');
    g.fillStyle=halo;g.beginPath();g.arc(bx,by-r*.5,r*4.5,0,Math.PI*2);g.fill();
    g.globalCompositeOperation='source-over';
    // glass dome: deep blue rim, lighter inside, with the bright spot travelling across it
    const dome=g.createRadialGradient(bx+side*r*.55,by-r*.55,r*.1,bx,by-r*.3,r*1.1);
    dome.addColorStop(0,'rgba(235,248,255,'+(.55+.45*glow)+')');dome.addColorStop(.35,'#5fb4ff');dome.addColorStop(1,'#123d7a');
    g.fillStyle=dome;g.beginPath();g.ellipse(bx,by-r*.2,r,r*.95,0,Math.PI,0);g.closePath();g.fill();
    g.strokeStyle='rgba(10,20,40,.7)';g.lineWidth=Math.max(1,k*.8);g.stroke();
    // tiny fixed specular highlight so it reads as glass
    g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(bx-r*.38,by-r*.78,r*.22,r*.12,-.5,0,Math.PI*2);g.fill();
    g.restore();
    g.restore();
  }
  function menuHeli(g,x,y,scale,t,still){drawShip(g,{x,y,vx:still?0:260,thrust:still?0:.6},t,HELI_SCALE*scale);}
  const actorCells=[...C.CHARACTERS,...C.SKINS.filter(s=>s.sprite)], actorSprites=new Map(), rigs=new Map();
  function actorSprite(id) {
    if(actorSprites.has(id))return actorSprites.get(id);
    if(id.startsWith('unit_')){
      if(!ready(armour))return null;
      const i=C.CHARACTERS.findIndex(c=>id==='unit_'+c.id);
      const c=document.createElement('canvas');c.width=c.height=144;
      c.getContext('2d').drawImage(armour,i*144,0,144,144,0,0,144,144);
      actorSprites.set(id,c);return c;
    }
    if(!ready(actors))return null;
    const index=actorCells.findIndex(c=>c.id===id);if(index<0)return null;
    const [,,w,h]=actorCells[index].sprite;
    const can=document.createElement('canvas');can.width=w;can.height=h;
    can.getContext('2d').drawImage(actors,(index%5)*136,Math.floor(index/5)*144,w,h,0,0,w,h);
    actorSprites.set(id,can);return can;
  }
  // Team v2.6.1 runner sheets: one per outfit. A rig is just the character and outfit to draw, once its sheet has loaded.
  const RUNNER_SCALE=61/124;
  function rig(character,suit){
    if(!window.BlueRunner||!suit||!BlueRunner.ready(suit.id))return null;
    return {c:character.id,s:suit.id};
  }
  const drawRig=(g,r,x,y,frame,facing=1,scale=RUNNER_SCALE)=>BlueRunner.draw(g,r.c,r.s,frame,x,y,scale,facing);
  // Patient sheet: 4 poses per row (injured, looking up, rising, standing and waving); row 0 technician, row 1 courier.
  function drawPatient(g,person,frame,x,y,scale=.38){
    if(!ready(patients))return false;
    g.drawImage(patients,frame*220,person*234,220,234,Math.round(x-110*scale),Math.round(y-223*scale),220*scale,234*scale);
    return true;
  }
  function sprite(rect) {
    const key=rect.join(',');
    if (sprites.has(key)) return sprites.get(key);
    if (!ready(art)) return null;
    const can=document.createElement('canvas');
    const [x,y,w,h]=rect; can.width=w; can.height=h;
    const g=can.getContext('2d'); g.drawImage(art,x,y,w,h,0,0,w,h);
    // Remove only the connected, dark board margin. Keep interior ink outlines.
    try {
      const img=g.getImageData(0,0,w,h), d=img.data;
      const seen=new Uint8Array(w*h), queue=[];
      const visit=i=>{
        if(i<0||i>=w*h||seen[i]) return;
        seen[i]=1;
        const k=i*4,r=d[k],v=d[k+1],b=d[k+2];
        if(r<48&&v<47&&b<62&&b>=r-1&&b>=v) { d[k+3]=0; queue.push(i); }
      };
      for(let i=0;i<w;i++) {visit(i);visit(w*(h-1)+i);}
      for(let j=0;j<h;j++) {visit(j*w);visit(j*w+w-1);}
      while(queue.length) {const i=queue.pop();if(i%w)visit(i-1);if(i%w<w-1)visit(i+1);visit(i-w);visit(i+w);}
      g.putImageData(img,0,0);
    } catch (_) { /* file:// can restrict pixel reads. Original crop remains playable. */ }
    sprites.set(key,can);return can;
  }
  function portrait(can,c) {
    if(!ready(art))return;
    const g=can.getContext('2d');g.drawImage(art,...c.portrait,0,0,can.width,can.height);
  }
  const fittedSuits = new Map();
  function outfit(character, suit) {
    // The default 'Field issue' outfit is now the white response armour.
    if(!suit||suit.id==='base'){const unit=actorSprite('unit_'+character.id);if(unit)return unit;}
    // Prefer the team's pre-cut sheet (responders.png); fall back to the board crop until it loads.
    const body = (suit?.sprite ? actorSprite(suit.id) : actorSprite(character.id)) || sprite(suit?.sprite || character.sprite);
    // These two suits cover the whole head. The other cuts leave the wearer's face visible.
    if (!body || !suit?.sprite || suit.character === character.id || ['night','retro'].includes(suit.id)) return body;
    const key = character.id + '/' + suit.id;
    if (fittedSuits.has(key)) return fittedSuits.get(key);
    const head = actorSprite(character.id) || sprite(character.sprite);
    const model = document.createElement('canvas');
    const neckline = 0.47;
    model.width = Math.max(head.width, body.width);
    model.height = body.height;
    const g = model.getContext('2d');
    g.imageSmoothingEnabled = false;
    const seam = Math.round(model.height * neckline);
    const headCut = Math.round(head.height * neckline);
    const headWidth = Math.round(head.width * seam / headCut);
    g.drawImage(body, 0, seam, body.width, body.height-seam, (model.width-body.width)/2, seam, body.width, body.height-seam);
    g.drawImage(head, 0, 0, head.width, headCut, (model.width-headWidth)/2, 0, headWidth, seam);
    fittedSuits.set(key, model);
    return model;
  }
  function model(g,img,x,y,h) {
    if(!img)return;
    const w=h*img.width/img.height;g.imageSmoothingEnabled=false;
    g.drawImage(img,Math.round(x-w/2),Math.round(y-h),w,h);
  }
  // Cast, steel and light all use the same vanishing-free side projection as the colliders.
  function line(g,x,y,xx,yy,color,w=1){
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();
  }
  function panorama(g,width,run,profile,t){
    const index=run.stageIndex, theme=C.stages[index], scroll=run.course.scroll;
    g.fillStyle='#171727';g.fillRect(0,0,width,C.H);
    if(ready(street)){
      const sh=street.height/4, w=street.width*(C.FLOOR+15)/sh;
      // Start at a composed landmark, then let the skyline travel slowly in parallax.
      const origin=scroll*.17+[.70,.23,.65,.53][index]*(w-width);
      const first=Math.floor(origin/w);
      for(let i=first;i<=first+1;i++){
        g.save();g.translate(i*w-origin+(i%2?w:0),0);g.scale(i%2?-1:1,1);
        g.drawImage(street,0,index*sh+1,street.width,sh-2,0,0,w+1,C.FLOOR+15);g.restore();
      }
    }
    const shade=g.createLinearGradient(0,0,0,C.FLOOR);
    shade.addColorStop(0,'#04061916');shade.addColorStop(.64,'#09091d08');shade.addColorStop(1,'#080b1e88');
    g.fillStyle=shade;g.fillRect(0,0,width,C.FLOOR);
    if(!profile.reduced){
      for(let i=0;i<33;i++){
        let x=((i*173.4-t*(index===0?67:21)-scroll*.13)%width+width)%width;
        const y=(i*89+t*([210,29,14,39][index]+i%8))%C.FLOOR;
        if(index===0)line(g,x,y,x-3,y+10,'#abd3ff47');
        else {g.fillStyle=['','#ffa6ccaa','#a1ffd98a','#ffd086ad'][index];g.fillRect(x+Math.sin(i+t)*10,y,index===1?4:2,2);}
      }
    }
    // A second moving layer with district-specific silhouettes.
    for(let x=-(scroll*.48%470);x<width;x+=470){
      if(index===0){line(g,x-100,172,x+110,193,'#171329be',2);line(g,x+110,193,x+370,175,'#171329be',2);}
      if(index===1){line(g,x,292,x+470,292,'#252541b0',6);line(g,x+60,294,x+92,333,'#292542d0',5);}
      if(index===2){g.fillStyle='#35564dde';g.fillRect(x,340,150,5);line(g,x+6,345,x+30,360,'#315549',4);}
      if(index===3){g.fillStyle='#ffe3a21c';g.beginPath();g.moveTo(x,360);g.lineTo(x+125+Math.sin(t*.3)*28,50);g.lineTo(x+188+Math.sin(t*.3)*28,50);g.fill();}
    }
    const ground=g.createLinearGradient(0,C.FLOOR,0,C.H);ground.addColorStop(0,'#313642');ground.addColorStop(.2,'#192331');ground.addColorStop(1,'#0c101a');
    g.fillStyle=ground;g.fillRect(0,C.FLOOR,width,C.H-C.FLOOR);
    g.fillStyle=theme.accent;g.fillRect(0,C.FLOOR,width,2);
    for(let x=-(scroll%96);x<width;x+=96){
      g.fillStyle='#667484';g.fillRect(x+4,C.FLOOR+3,80,2);
      line(g,x+70,C.FLOOR+5,x+40,C.H,'#0b1019',2);
      g.fillStyle=theme.accent+'42';g.fillRect(x+11,C.FLOOR+15,35,2);g.fillRect(x+17,C.FLOOR+21,18,1);
      for(let k=0;k<6;k++){g.fillStyle='#0c121b';g.fillRect(x+k*4,C.FLOOR+39,2,7);}
    }
  }
  function deck(g,p,theme,stage){
    const {x,y,w}=p;g.save();g.translate(Math.round(x),y);
    if(p.off>0){g.setLineDash([4,9]);line(g,0,0,w,0,'#f9a67566');g.restore();return;}
    if(p.fuse!=null){g.translate(Math.sin(p.fuse*75)*1.6,1);}
    if(p.rail){g.fillStyle='#bb6990';g.fillRect(-6,10,w+12,8);line(g,-20,27,w+20,27,'#ffbde86a',2);}
    if(p.lift){line(g,8,0,8,-y,'#869ba1aa',2);line(g,w-8,0,w-8,-y,'#869ba1aa',2);}

    const metal=g.createLinearGradient(0,0,0,21);
    metal.addColorStop(0,'#98a9ad');metal.addColorStop(.14,'#414958');metal.addColorStop(.48,'#1d2430');metal.addColorStop(1,'#101525');
    g.fillStyle=metal;g.fillRect(0,0,w,16);
    g.fillStyle=p.fuse!=null?'#ff914f':theme.accent;g.fillRect(0,-2,w,3);g.fillStyle='#eafaff';g.fillRect(1,-2,w,1);
    for(let k=10;k<w-5;k+=34){g.fillStyle='#737b85';g.fillRect(k,5,3,3);g.fillStyle=theme.accent+'8a';g.fillRect(k+6,9,14,2);}
    const brace=stage===1?'#5d3748':stage===2?'#244446':stage===3?'#4a3c35':'#303448';
    for(let k=0;k<w-22;k+=38){line(g,k,15,k+16,28,brace,3);line(g,k+16,28,k+35,15,brace,3);}
    line(g,4,28,w-4,28,'#202635',3);
    if(stage===1){g.fillStyle='#bc7a68';g.fillRect(3,16,w-6,2);}
    if(stage===2){line(g,8,26,w-12,26,'#62a790',3);}
    if(stage===3){for(let k=4;k<w;k+=22)line(g,k,3,k-6,10,'#c4994c',3);}
    g.restore();
  }
  const cell={turret:0,drone:1,traffic:2,cable:3,gate:4,press:5};
  function machineFrame(type) {
    if(machineFrames.has(type))return machineFrames.get(type);
    if(!ready(machines))return null;
    const i=cell[type],cw=Math.floor(machines.width/3),ch=Math.floor(machines.height/2);
    const sx=i%3*cw,sy=Math.floor(i/3)*ch;
    let bounds=[sx,sy,cw,ch];
    // Tighten each transparent cell without distorting its original aspect ratio.
    try{
      const can=document.createElement('canvas');can.width=cw;can.height=ch;
      const ctx=can.getContext('2d');ctx.drawImage(machines,sx,sy,cw,ch,0,0,cw,ch);
      const d=ctx.getImageData(0,0,cw,ch).data;let l=cw,r=-1,top=ch,b=-1;
      for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)if(d[(y*cw+x)*4+3]>65){l=Math.min(x,l);r=Math.max(x,r);top=Math.min(y,top);b=Math.max(y,b);}
      if(r>=l)bounds=[sx+l,sy+top,r-l+1,b-top+1];
    }catch(_){}
    machineFrames.set(type,bounds);return bounds;
  }
  function hazard(g,h,run){
    if(h.pending)return;
    const rect=machineFrame(h.type);
    g.save();if(h.hit||h.open)g.globalAlpha=.45;
    if(rect){
      const height=h.type==='press'?h.h+16:h.h+12;
      const width=Math.max(h.w+7,Math.min(height*rect[2]/rect[3],h.w+36));
      if(h.type==='press'){line(g,h.x+10,h.y,h.x+10,105,'#697084',4);line(g,h.x+28,h.y,h.x+28,105,'#353e51',5);}
      g.drawImage(machines,...rect,h.x+(h.w-width)/2,h.y+h.h-height,width,height);
    } else {g.fillStyle='#813e53';g.fillRect(h.x,h.y,h.w,h.h);}
    if(h.mode==='warn'){
      const sx=h.x-5, sy=h.y+h.h*.48;
      const col=h.clock<.32?'#ffbd77':'#ff858d';g.globalAlpha=.9;
      g.setLineDash([7,5]);line(g,sx,sy,run.player.x,h.aimY,col,1.5);g.setLineDash([]);
      g.strokeStyle=col;g.beginPath();g.arc(run.player.x,h.aimY,8+9*h.clock,0,Math.PI*2);g.stroke();
      g.fillStyle=col;g.font='bold 16px Orbitron, monospace';g.fillText('!',sx-3,sy-8);
    }
    g.restore();
  }
  // Sample the supplied K face, excluding the photograph's white surround.
  const coinImage=new Image();
  coinImage.src='assets/khrome-reference.png';
  let coinFace=null;
  function khrome(g,x,y,size){
    if(!coinFace && ready(coinImage)){
      coinFace=document.createElement('canvas');coinFace.width=coinFace.height=96;
      const ctx=coinFace.getContext('2d');
      ctx.beginPath();ctx.arc(48,48,47,0,Math.PI*2);ctx.clip();
      ctx.drawImage(coinImage,147,89,427,434,0,0,96,96);
    }
    if(coinFace){g.drawImage(coinFace,x-size/2,y-size/2,size,size);return;}
    g.fillStyle='#e6b657';g.beginPath();g.arc(x,y,size*.45,0,Math.PI*2);g.fill();
    g.fillStyle='#332747';g.textAlign='center';g.font='bold '+Math.round(size*.63)+'px Orbitron, monospace';g.fillText('K',x,y+size*.22);
  }
  const boostIcon=document.createElement('canvas');boostIcon.width=84;boostIcon.height=64;
  {
    const g=boostIcon.getContext('2d');g.translate(42,32);
    const shape=(points,fill,stroke,width=2)=>{
      g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
      g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
    };
    for(const side of [-1,1]){
      g.save();g.scale(side,1);
      shape([[11,-4],[38,-16],[34,-4],[25,0],[31,-1],[25,8],[13,12]],'#2b9eaf','#102738',3);
      shape([[12,-4],[37,-14],[33,-8],[16,0]],'#bffff8');
      shape([[14,4],[29,-2],[25,3],[16,7]],'#66efec');g.restore();
    }
    shape([[0,-27],[20,-16],[18,12],[0,25],[-18,14],[-21,-13]],'#156c85','#0a1a31',4);
    shape([[0,-23],[16,-14],[14,10],[0,20],[-14,10],[-16,-11]],'#11324c','#69fff3',3);
    shape([[1,-18],[12,-18],[4,-3],[13,-4],[-9,17],[-4,3],[-13,4]],'#ffe894','#d07929',2);
    shape([[2,-16],[9,-16],[0,-1],[-5,0]],'#fff9d5');
    shape([[-9,19],[0,25],[10,18],[6,26],[0,30],[-5,27]],'#ffe5a0');
  }
  function pickup(g,item,t,reduced){
    const x=item.x,y=item.y+(reduced?0:Math.sin(t*4+item.x*.007)*2);
    g.save();
    if(item.kind==='coin'){
      khrome(g,x,y,26);
    }else{
      g.shadowColor='#3cf8e9';g.shadowBlur=reduced?4:9+3*Math.sin(t*5);
      g.drawImage(boostIcon,x-34,y-29,68,52);g.shadowBlur=0;
      g.fillStyle='#0b1e30';g.fillRect(x-11,y+15,22,12);
      g.fillStyle='#9cfff3';g.textAlign='center';g.font='bold 11px Orbitron, monospace';g.fillText('×2',x,y+25);
    }
    g.restore();
  }
  function paint(can,run,profile,t,hold,label){
    const g=can.getContext('2d');const width=can.width;const theme=C.stages[run.stageIndex];
    g.imageSmoothingEnabled=false;panorama(g,width,run,profile,run.course.clock);
    if(run.netRun)netStreaks(g,run,profile.reduced);
    const camera=width<700?85:0;g.save();g.translate(-camera,0);
    for(const platform of run.course.platforms)deck(g,platform,theme,run.stageIndex);
    for(const item of run.course.pickups)if(!item.taken && item.x>camera-42 && item.x<width+camera+42)pickup(g,item,t,profile.reduced);
    run.course.hazards.forEach(h=>hazard(g,h,run));
    if(run.door) {
      const x=run.door.x,pulse=.6+.4*Math.sin(run.time*5),near=run.nearDoor;
      const red=run.door.kind==='red',edge=red?'#ff3b4f':'#88caff',glow=red?'#ff2b3a':'#559eff',fill=red?'#2a0810':'#0a172c';
      g.save();g.shadowColor=glow;g.shadowBlur=(near?26:14)*pulse;g.fillStyle=fill;g.fillRect(x-25,C.FLOOR-80,50,80);g.strokeStyle=edge;g.lineWidth=3;g.strokeRect(x-25,C.FLOOR-80,50,80);g.restore();
      // Digital net pattern inside the door.
      g.save();g.strokeStyle=edge;g.globalAlpha=.3+.25*pulse;g.lineWidth=1;g.beginPath();
      for(let i=1;i<5;i++){g.moveTo(x-25+i*10,C.FLOOR-80);g.lineTo(x-25+i*10,C.FLOOR);}
      for(let j=1;j<8;j++){g.moveTo(x-25,C.FLOOR-80+j*10);g.lineTo(x+25,C.FLOOR-80+j*10);}
      g.stroke();g.restore();
      g.fillStyle=edge;g.font='bold 24px Orbitron, monospace';g.fillText('◇',x-8,C.FLOOR-44);
    }
    if(run.netRun){
      g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='screen';g.fillStyle=run.netRun.kind==='red'?'rgba(255,51,87,.12)':'rgba(61,151,255,.12)';g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore();
      netGlitch(g,run,profile.reduced);
    }
    if(run.slowmo>0){
      g.save();g.setTransform(1,0,0,1,0,0);g.fillStyle='rgba(115,255,239,'+(.12*run.slowmo).toFixed(3)+')';g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore();
    }
    const finishX=run.player.x+(run.finish-run.distance)/C.METRES_PER_PIXEL;
    if(finishX<width+camera+65){
      g.fillStyle='#091e32';g.fillRect(finishX-5,C.FLOOR-122,10,122);
      g.fillStyle=theme.accent;g.fillRect(finishX-4,C.FLOOR-122,2,122);
      for(let row=0;row<3;row++)for(let col=0;col<6;col++){
        g.fillStyle=(row+col)%2?'#203045':'#d9fff0';g.fillRect(finishX+col*8,C.FLOOR-122+row*8,8,8);
      }
    }
    const survivor=run.recovered;
    if(survivor)drawPatient(g,survivor.person,survivor.elapsed<.25?1:survivor.elapsed<.5?2:3,survivor.x,survivor.y);
    if(run.patient && run.patient.x<=run.player.x+800){
      const p=run.patient; const col=p.heavy?'#ff858d':'#ffe196';drawPatient(g,p.person||0,0,p.x,p.y);
      g.textAlign='center';g.font='bold 13px Share, sans-serif';
      const text=label+' '+Math.ceil(p.time)+'s',w=g.measureText(text).width+16;
      g.fillStyle='#151b2b';g.fillRect(p.x-w/2,p.y-73,w,23);g.fillStyle=col;g.fillRect(p.x-w/2,p.y-75,w,2);
      g.fillText(text,p.x,p.y-57);g.font='bold 22px Orbitron, monospace';g.fillText('!',p.x,p.y-30);
    }
    const c=C.CHARACTERS.find(a=>a.id===profile.selected);
    const s=C.SKINS.find(a=>a.id===profile.equipped[c.id]);
    for(const shot of run.course.shots){
      g.save();g.shadowColor='#ff8456';g.shadowBlur=13;line(g,shot.x-shot.vx*.04,shot.y-shot.vy*.04,shot.x,shot.y,'#ff956e',6);line(g,shot.x-shot.vx*.024,shot.y-shot.vy*.024,shot.x,shot.y,'#fff3cc',3);g.restore();
    }
    const p=run.player, moving=run.velocity>12;
    const img=outfit(c,s);
    const step=Math.sin(run.legPhase), bob=p.grounded&&moving?Math.abs(step)*3:0;
    const hidden=(run.intro&&!run.intro.visible)||(run.warp&&run.warp.t>.55&&run.warp.t<2.05);
    const heli=run.intro?.heli||run.heliLeave?.heli;if(heli)drawShip(g,heli,run.elapsed||0);
    if(!hidden){g.fillStyle='#090c185a';g.beginPath();g.ellipse(p.x,p.support?.y||C.FLOOR,18+7*(run.slidePose||0),3,0,0,Math.PI*2);g.fill();}
    if(run.boost>0||run.dashTime>0){
      g.save();
      if(run.boost>0){
        const flame=g.createLinearGradient(p.x-112,0,p.x-8,0);
        flame.addColorStop(0,'#37e6f200');flame.addColorStop(.62,'#2ff5dbb8');flame.addColorStop(1,'#fff3a5');
        g.fillStyle=flame;
        g.save();g.translate(0,10*(run.slidePose||0));
        for(const [dy,length] of [[-39,89],[-29,112],[-19,64]]){
          g.beginPath();g.moveTo(p.x-8,p.y+dy-6);g.lineTo(p.x-length,p.y+dy+1);g.lineTo(p.x-8,p.y+dy+7);g.fill();
        }
        g.restore();
      }
      const ghost=rig(c,s||C.SKINS[0]);if(!profile.reduced)for(let i=3;i>0;i--){g.globalAlpha=.45/i;if(ghost)drawRig(g,ghost,p.x-13*i,p.y,BlueRunner.frameFor(run),run.facing);else model(g,img,p.x-13*i,p.y-bob,61);}
      g.restore();
    }
    const actor=rig(c,s||C.SKINS[0]);
    if(!profile.reduced)paintDust(g,run.course.effects,run.stageIndex);
    if(hidden){}
    else if(run.death){deadRunner(g,run,actor,img);}
    else if(actor){
      // Team rig: jointed legs, run, dash and slide poses from the art (no stretching).
      g.save();
      if(run.protection>0&&Math.floor(run.time*10)%2===0)g.globalAlpha=.35;if(run.hurtFlash>0)g.filter='sepia(1) saturate(8) hue-rotate(-50deg) opacity(.75)';
      drawRig(g,actor,p.x,p.y,BlueRunner.frameFor(run),run.facing);
      g.restore();
    }else if(run.sliding>0&&img){
      // Slide pose built from the outfit art: torso leans back from the hips, boots point forward. No scaling.
      const height=62,w=height*img.width/img.height,split=Math.round(img.height*.73),hip=-height+split/img.height*height,half=Math.floor(img.width/2);
      g.save();g.translate(p.x,p.y);g.scale(run.facing,1);
      if(run.protection>0&&Math.floor(run.time*10)%2===0)g.globalAlpha=.35;if(run.hurtFlash>0)g.filter='sepia(1) saturate(8) hue-rotate(-50deg) opacity(.75)';
      for(let j=0;j<2;j++){g.save();g.translate(-2+j*5,-7);g.rotate(-Math.PI/2+.22);g.drawImage(img,j*half,split,j?img.width-half:half,img.height-split,-w*.25,0,w*.51,-hip);g.restore();}
      g.save();g.translate(-3,-12);g.rotate(-1.1);g.drawImage(img,0,0,img.width,split,-w/2,-(height+hip),w,height+hip+.5);g.restore();
      g.restore();
      if(!profile.reduced){g.save();for(let k=0;k<5;k++){const a=(run.time*9+k*.7)%1;g.globalAlpha=.45*(1-a);g.fillStyle='#d6d6da';g.fillRect(p.x-14-a*34-k*3,p.y-3-a*7,3,2);}g.restore();}
    }else{
    g.save();g.translate(p.x,p.y-bob);g.scale(run.facing,1);
    g.rotate(run.dashTime>0?.12:p.grounded&&moving?step*.035:0);
    if(run.protection>0&&Math.floor(run.time*10)%2===0)g.globalAlpha=.35;if(run.hurtFlash>0)g.filter='sepia(1) saturate(8) hue-rotate(-50deg) opacity(.75)';
    if(img){
      const height=62, w=height*img.width/img.height;
      // Anchor the upper body and animate two independently striding boot silhouettes.
      const split=Math.round(img.height*.73),hip=-height+split/img.height*height;
      g.drawImage(img,0,0,img.width,split,-w/2,-height,w,hip+height+.5);
      const half=Math.floor(img.width/2);
      for(let j=0;j<2;j++){
        const stride=p.grounded&&moving?step*(j?-1:1):0;
        g.save();g.translate((j?1:-1)*w*.22,hip);g.rotate(stride*.31);
        g.drawImage(img,j*half,split,j?img.width-half:half,img.height-split,-w*.25,0,w*.51,-hip);g.restore();
      }
    }
    g.restore();
    }
    if(run.heartBreak>0)heartBreak(g,p.x+26,p.y-74,1-run.heartBreak/.8);
    if(run.netRun&&!profile.reduced)runnerGlitch(g,run,p);
    if(run.doorPrompt && (run.state==='running' || run.state==='doorMiss'))spacePrompt(g,p.x,p.y-92,run);
    if(run.deadPatient){const d=run.deadPatient,k=Math.min(1,d.elapsed/1.4);
      g.save();g.globalAlpha=Math.max(0,1-k*1.4);drawPatient(g,d.person,0,d.x,d.y);g.restore();skull(g,d.x,d.y-58-k*22,k);}
    if(!profile.reduced){
      for(const e of run.course.effects){if(e.kind==='dust')continue;g.globalAlpha=Math.min(1,e.ttl*3);g.fillStyle=e.color;g.fillRect(e.x,e.y,3,2);}g.globalAlpha=1;
      // Net door events: a few faint speed lines tinted to the door colour (boost lines take over while boosted).
      if(run.netRun&&run.boost<=0)for(let i=0;i<5;i++){
        const x=(width+180-(run.time*420+i*211)%(width+180));
        line(g,x,70+(i*83)%280,x+40,70+(i*83)%280,run.netRun.kind==='red'?'#ff6b7a66':'#7fb6ff55');
      }
      if(run.boost>0)for(let i=0;i<12;i++){
        const x=(width+180-(run.time*520+i*139)%(width+180));
        line(g,x,56+(i*67)%291,x+55+i%36,56+(i*67)%291,'#a7fff38c');
      }
    }
    abilityWorldFx(g,run,p,actor,profile.reduced);
    g.restore();
    abilityScreenFx(g,run,profile.reduced);
  }
  // Slide dust puffs, tinted per district (team art).
  const dustColours=[['#8b91a1','#c0b3ad'],['#9a8d9f','#d2bac3'],['#739594','#bbc7b7'],['#aa9380','#dbc2a0']];
  function paintDust(g,puffs,stage){
    const [shade,light]=dustColours[stage]||dustColours[0];
    g.save();
    for(const e of puffs){
      if(e.kind!=='dust')continue;
      const age=1-Math.max(0,e.ttl)/e.life;
      const x=Math.round(e.x),y=Math.round(e.y),r=2+Math.floor(age*5)+e.variant;
      g.globalAlpha=.88*(1-age);g.fillStyle=shade;
      g.fillRect(x-r,y-r,r*2+2,r);g.fillRect(x-r*2,y-r+1,r+2,r-1);
      g.fillStyle=light;g.fillRect(x-r,y-r-2,r+1,2);
      g.fillRect(x-r*2-4,y-r*(1+e.variant),2,2);
    }
    g.restore();
  }
  // Heart-break effect for a lost life. k runs 0 -> 1: the heart cracks, then its halves fall apart and fade.
  // Flatline: the runner topples backwards onto the street (red hurt tint), then a tombstone skull rises out of them.
  function deadRunner(g,run,actor,img){
    const d=run.death,k=Math.min(1,d.elapsed/.45),fall=k*k,ground=d.y,lift=d.air*(1-fall);
    g.save();g.translate(d.x,ground-lift);g.rotate(-fall*Math.PI/2);
    g.filter='sepia(1) saturate('+(6-4*k)+') hue-rotate(-50deg) brightness('+(1-.35*k)+')';
    if(actor)drawRig(g,actor,0,0,BlueRunner.frames.contact);else if(img)model(g,img,0,0,61);
    g.restore();
    if(d.elapsed>.3&&d.elapsed<4.1)tombSkull(g,d.x0,ground-30,Math.min(1,(d.elapsed-.3)/3.8));
  }
  function tombSkull(g,x,y,k){
    // Floats from where the runner fell to above the top of the screen, fading out steadily on the way up.
    const pop=Math.min(1,k*12),scale=.55+.45*pop,rise=(y+50)*(k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2)*.35+(y+50)*k*.65,fade=Math.max(0,1-Math.pow(k,1.3));
    g.save();g.globalAlpha=fade;g.translate(x,y-rise);g.rotate(Math.sin(k*9)*.06*(1-k));g.scale(scale,scale);
    // Headstone: rounded top, neon red edge.
    g.beginPath();g.moveTo(-17,16);g.lineTo(-17,-10);g.arc(0,-10,17,Math.PI,0);g.lineTo(17,16);g.closePath();
    g.fillStyle='#2a1218';g.shadowColor='#ff2b3a';g.shadowBlur=16;g.fill();g.lineWidth=2.5;g.strokeStyle='#ff3b4f';g.stroke();
    g.shadowBlur=0;g.fillStyle='#ff3b4f';g.fillRect(-19,14,38,5);
    g.restore();
    // Skull on the stone, drawn with the same skull as a lost patient.
    g.save();g.globalAlpha=fade;g.translate(x,y-rise);g.scale(scale,scale);
    g.fillStyle='#ffd9dd';g.shadowColor='#ff2b3a';g.shadowBlur=8;const s=8;
    g.beginPath();g.arc(0,-6,s,Math.PI*.95,Math.PI*.05);g.lineTo(s*.62,-6+s*.95);g.lineTo(-s*.62,-6+s*.95);g.closePath();g.fill();
    g.shadowBlur=0;g.fillStyle='#2a1218';g.beginPath();g.arc(-s*.4,-6+s*.05,s*.27,0,Math.PI*2);g.arc(s*.4,-6+s*.05,s*.27,0,Math.PI*2);g.fill();
    g.beginPath();g.moveTo(0,-6+s*.35);g.lineTo(-s*.12,-6+s*.58);g.lineTo(s*.12,-6+s*.58);g.closePath();g.fill();
    g.fillStyle='#ffd9dd';g.font='bold 7px Orbitron, monospace';g.textAlign='center';g.fillText('RIP',0,12);
    g.restore();
  }
  // Main menu: one crew member running in place with the team rig (feet at x,y).
  function menuRunner(g,index,x,y,phase,scale,suit=C.SKINS[0]){
    const c=C.CHARACTERS[index%C.CHARACTERS.length],r=rig(c,suit)||rig(c,C.SKINS[0]);if(!r||!window.BlueRunner)return false;
    const step=Math.sin(phase),bob=Math.abs(step)*3;
    g.save();g.translate(x,y);g.scale(scale,scale);
    g.fillStyle='#00000066';g.beginPath();g.ellipse(0,1,17,3,0,0,Math.PI*2);g.fill();
    drawRig(g,r,0,0,BlueRunner.frameAt(phase/(Math.PI*2)));g.restore();return true;
  }
  // Net door prompt: a retro beige spacebar with a short orange down arrow, pressing itself, above the runner's head.
  // Missed: a red X crosses it out, it turns grey and stops, then fades while the street is frozen.
  function spacePrompt(g,x,y,run){
    const active=run.nearDoor;
    const alpha=active?1:Math.min(1,run.doorPrompt.missLeft/.15);
    if(alpha<=0)return;
    const w=64,h=20,lip=5;
    const progress=1-run.slowmo/C.DOOR_SLOW_SECONDS;
    const dy=active?Math.sin(Math.PI*progress)*(lip-1):0;
    const top=active?'#e9dcc0':'#9a9a9a',side=active?'#c9b994':'#777',edge=active?'#a3916c':'#555',ink=active?'#ff8a1f':'#666';
    g.save();g.globalAlpha*=alpha;g.translate(x-w/2,y-h/2);
    const box=(bx,by,bw,bh,r,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(bx+r,by);g.arcTo(bx+bw,by,bx+bw,by+bh,r);g.arcTo(bx+bw,by+bh,bx,by+bh,r);g.arcTo(bx,by+bh,bx,by,r);g.arcTo(bx,by,bx+bw,by,r);g.closePath();g.fill();};
    g.fillStyle='#00000055';g.beginPath();g.ellipse(w/2,h+lip+3,w*.48,3,0,0,Math.PI*2);g.fill();
    box(0,lip,w,h,5,edge);                       // the key's lip (its 3D depth), shrinks as it is pressed
    box(0,dy,w,h+lip-dy,5,side);
    box(3,dy+1,w-6,h-4,4,top);                   // the key top
    g.fillStyle=ink;g.beginPath();const ax=w/2,ay=dy+3;                // short orange arrow pointing down
    g.fillRect(ax-2,ay,4,6);g.moveTo(ax-6,ay+6);g.lineTo(ax+6,ay+6);g.lineTo(ax,ay+12);g.closePath();g.fill();
    if(!active){g.strokeStyle='#ff2b3a';g.lineWidth=4;g.lineCap='round';g.shadowColor='#ff2b3a';g.shadowBlur=6;
      g.beginPath();g.moveTo(-4,-6);g.lineTo(w+4,h+lip+4);g.moveTo(w+4,-6);g.lineTo(-4,h+lip+4);g.stroke();}
    g.restore();
  }
  // Inside a net dimension: a faint digital net over everything, thin glitch slices that tear sideways now and then,
  // and small pulses of the dimension's colour rippling out.
  const hash=n=>{n=Math.imul(n^61,0x45d9f3b);n=Math.imul(n^(n>>>15),0x2c1b3c6d);return ((n^(n>>>13))>>>0)/4294967296;};
  function netGlitch(g,run,calm){
    const w=g.canvas.width,h=g.canvas.height,t=run.elapsed||0,red=run.netRun.kind==='red',rgb=red?'150,40,60':'50,95,160';
    g.save();g.setTransform(1,0,0,1,0,0);
    // the net
    const shift=(t*18)%32;g.strokeStyle='rgba('+rgb+','+(.06+.03*Math.sin(t*3))+')';g.lineWidth=1;g.beginPath();
    for(let x=-shift;x<w;x+=32){g.moveTo(x,0);g.lineTo(x,h);}for(let y=shift;y<h;y+=32){g.moveTo(0,y);g.lineTo(w,y);}g.stroke();
    if(calm){g.restore();return;}
    // glitch slices: a couple of short tears in each 0.7 s window
    const win=Math.floor(t/.7),phase=t-win*.7;
    for(let k=0;k<2;k++){const at=hash(win*31+k)*.6;if(phase>at&&phase<at+.09){const sy=hash(win*17+k*5)*h,sh=4+hash(win*11+k)*18,dx=(hash(win*3+k)-.5)*60;
      g.drawImage(g.canvas,0,sy,w,sh,dx,sy,w,sh);g.fillStyle='rgba('+rgb+',.14)';g.fillRect(0,sy,w,sh);}}
    g.restore();
  }
  // Net dimension background: jagged, stepped digital streaks running down in columns at random places, with a faint
  // split-colour ghost (like the title and FLATLINED glitches), small bright nodes, data packets sliding down, uneven
  // flicker, and the odd sideways link between neighbouring streaks so they read a little like a web.
  function netStreaks(g,run,calm){
    const w=g.canvas.width,h=g.canvas.height,t=run.elapsed||0,red=run.netRun.kind==='red';
    const main=red?'255,95,115':'110,180,255',ghost=red?'255,170,90':'175,125,255',cols=7,tops=[];
    g.save();g.setTransform(1,0,0,1,0,0);g.lineCap='square';
    for(let c=0;c<cols;c++){
      const life=1.6+hash(c*31+3)*1.6,epoch=Math.floor((t+c*.37)/life),seed=c*1009+epoch*7919;
      const end=h*(.45+hash(seed+1)*.6),flick=calm?1:(hash(Math.floor(t*12)*13+c)>.15?1:.3),a=(.16+.12*hash(seed+2))*flick;
      let x=hash(seed)*w,y=-8;const pts=[[x,y]];
      for(let k=0;y<end&&k<40;k++){y+=12+hash(seed+10+k)*40;pts.push([x,y]);x+=Math.round((hash(seed+60+k)-.5)*5)*2;pts.push([x,y]);}
      tops.push({x:pts[0][0],pts,seed,a});
      for(const [col,dx,alpha,lw] of [[ghost,2,a*.5,1],[main,0,a,1.5]]){g.strokeStyle='rgba('+col+','+alpha+')';g.lineWidth=lw;g.beginPath();
        pts.forEach(([px,py],i)=>i?g.lineTo(px+dx,py):g.moveTo(px+dx,py));g.stroke();}
      g.fillStyle='rgba('+main+','+Math.min(.7,a*2.4)+')';for(let i=2;i<pts.length;i+=3)if(hash(seed+200+i)>.55)g.fillRect(pts[i][0]-1.5,pts[i][1]-1.5,3,3);
      if(!calm){const k=((t*(.35+hash(seed+5)*.4))+hash(seed+6))%1,pi=Math.min(pts.length-1,Math.floor(k*(pts.length-1)));
        const [px,py]=pts[pi];g.fillStyle='rgba(235,245,255,'+Math.min(.85,a*3)+')';g.fillRect(px-1,py,2,7);}
    }
    // occasional sideways links between neighbouring streaks
    tops.sort((p,q)=>p.x-q.x);for(let i=0;i<tops.length-1;i++){const A=tops[i],B=tops[i+1];if(B.x-A.x>170||hash(A.seed+B.seed)<.5)continue;
      const ly=40+hash(A.seed*3+B.seed)*(h*.5);g.strokeStyle='rgba('+main+','+Math.min(A.a,B.a)*.8+')';g.lineWidth=1;g.setLineDash([4,3]);
      g.beginPath();g.moveTo(A.x,ly);g.lineTo(B.x,ly+Math.round((hash(A.seed+9)-.5)*6)*2);g.stroke();g.setLineDash([]);}
    g.restore();
  }
  // In a net dimension the runner glitches in grey now and then (rarely): their sprite splits into a few
  // horizontal slices that jump sideways, drained of colour, for about a fifth of a second.
  function runnerGlitch(g,run,p){
    const t=run.elapsed||0,win=Math.floor(t/2.5),start=.2+hash(win*97+5)*2,age=t-win*2.5-start;
    if(age<0||age>.2)return;
    const x0=Math.round(p.x-36),y0=Math.round(p.y-72),bw=72,bh=76,n=4;
    g.save();g.setTransform(1,0,0,1,0,0);g.filter='grayscale(1) contrast(1.25) brightness(1.1)';
    for(let k=0;k<n;k++){const sy=y0+Math.floor(bh*k/n),sh=Math.ceil(bh/n),dx=(hash(win*13+k*7+Math.floor(age*40))-.5)*18;
      g.drawImage(g.canvas,x0,sy,bw,sh,x0+dx,sy,bw,sh);}
    g.filter='none';g.fillStyle='rgba(200,200,205,.18)';g.fillRect(x0-10,y0+Math.floor(hash(win+Math.floor(age*30))*bh),bw+20,3);
    g.restore();
  }
  // ===== Special abilities: team art (code-drawn versions remain as fallbacks while images load) =====
  const AB_IMG={};for(const id of ['rainline','kitsune','jade','solstice']){AB_IMG[id]=new Image();AB_IMG[id].src='assets/ability-'+id+'.png';}
  const ABF={
    ring:[[4,4,46,43],[54,4,93,87],[151,4,159,134],[314,4,179,167],[497,4,215,204],[716,4,283,268]],
    sparkle:[[4,469,115,180],[123,469,124,186],[251,469,163,162],[418,469,163,180],[585,469,174,163]],
    katana:[4,4,258,46],
    slash:[[271,84,242,141],[517,84,301,195],[904,84,178,169]],
    spark:[[4,283,129,130],[137,283,172,161],[313,283,176,170]],
    petal:[[366,457,103,88],[473,457,88,89],[596,457,88,94]],
    open:[[4,4,78,50],[86,4,107,83],[197,4,126,120],[327,4,152,142],[483,4,165,164],[652,4,170,170],[826,4,183,182]],
    loop:[[4,190,172,175],[180,190,174,175],[358,190,173,175],[535,190,174,175],[713,190,174,192]],
    hyper:[899,190,381,192],
    close:[[4,386,159,156],[167,386,147,146],[318,386,133,134],[455,386,119,116],[578,386,98,93],[680,386,85,81],[769,386,40,40]],
    bomb:[[70,25,170,205],[345,30,165,200],[598,15,185,215],[855,15,195,215],[1120,10,205,225]],
    boom:[[110,450,70,65],[320,395,185,185],[555,355,265,255],[870,395,195,185],[1165,425,120,110]],
    debris:[[55,595,180,150],[318,595,195,160],[598,595,195,165],[878,605,170,130],[1148,595,185,155]]};
  // Draw one frame centred on (x, y), scaled so its width (or height) matches size. Returns false if the art isn't loaded.
  function abFrame(g,id,r,x,y,size,byHeight=false,alpha=1){const im=AB_IMG[id];if(!im?.naturalWidth||!r)return false;
    const s=size/(byHeight?r[3]:r[2]);g.save();g.globalAlpha*=alpha;g.imageSmoothingEnabled=false;g.drawImage(im,r[0],r[1],r[2],r[3],x-r[2]*s/2,y-r[3]*s/2,r[2]*s,r[3]*s);g.restore();return true;}
  // Leading fist per runner pose (contact, passing, opposite, crouch, slide), relative to the feet, in game pixels.
  const KATANA_HAND=[[15.7,-19.7],[15.7,-19.7],[15.7,-19.7],[13.3,-21.6],[5.9,-25.6]];
  const trail=[];
  function abilityWorldFx(g,run,p,actor,reduced){
    const t=run.elapsed||0;
    // Overclock: split-colour afterimages trailing the runner (cyan / pink)
    if(run.timeSlow>0&&actor&&!reduced){
      if(!trail.at||trail.length===0||t-trail.last>.05){trail.push({x:p.x,y:p.y,f:BlueRunner.frameFor(run)});trail.last=t;if(trail.length>6)trail.shift();}
      trail.forEach((s,i)=>{g.save();g.globalAlpha=.1+i*.05;g.filter=i%2?'sepia(1) saturate(6) hue-rotate(140deg)':'sepia(1) saturate(6) hue-rotate(260deg)';
        drawRig(g,actor,s.x-(trail.length-i)*7,s.y,s.f,run.facing);g.restore();});
    } else trail.length=0;
    if(run.timeSlow>4.55){const k=(5-run.timeSlow)/.45;abFrame(g,'rainline',ABF.ring[Math.min(5,Math.floor(k*6))],p.x,p.y-30,60+k*90,false,1-k*.4);}
    if(run.timeSlow>0&&!reduced)for(let i=0;i<4;i++){const slot=Math.floor(t*.8+i*.25),age=(t*.8+i*.25)-slot,a=Math.min(1,run.timeSlow*2,(5-run.timeSlow)*3)*Math.sin(age*Math.PI)*.6;
      abFrame(g,'rainline',ABF.sparkle[(slot+i)%5],(hash(slot*5+i)*g.canvas.width)|0,40+hash(slot*7+i)*260+age*30,42,false,a);}
    // Ronin Guard: a glowing katana held forward; a crescent slash on each block
    // The katana's hilt sits in the runner's leading fist (measured from the runner sprites per pose); flatter when sliding.
    if(run.guard>0&&!run.warp){const a=Math.min(1,run.guard*4,(5-run.guard)*6),fr=window.BlueRunner?BlueRunner.frameFor(run):0,hand=KATANA_HAND[fr]||KATANA_HAND[0],
      hx=p.x+(run.facing||1)*hand[0],hy=p.y+hand[1],ang=(fr===4?-.2:fr===3?-.4:-.6)+Math.sin(t*3)*.05;
      if(AB_IMG.kitsune.naturalWidth){const r=ABF.katana,s=60/r[2];g.save();g.globalAlpha*=a;g.translate(hx,hy);g.rotate(ang);g.imageSmoothingEnabled=false;g.drawImage(AB_IMG.kitsune,r[0],r[1],r[2],r[3],-6,-r[3]*s/2,r[2]*s,r[3]*s);g.restore();
        if(!reduced){const k=(t*.9)%1;abFrame(g,'kitsune',ABF.petal[Math.floor(t*.9)%3],hx+Math.cos(ang)*44-k*30,hy+Math.sin(ang)*44+k*24,22,false,a*(1-k)*.8);}}
      else drawKatana(g,hx,hy,ang,a);}
    if(run.parry>0&&AB_IMG.kitsune.naturalWidth){const k=1-run.parry/.25;abFrame(g,'kitsune',ABF.slash[Math.min(2,Math.floor(k*3))],p.x+24,p.y-34,70+k*14,false,1-k*.3);
      abFrame(g,'kitsune',ABF.spark[Math.min(2,Math.floor(k*3))],p.x+38,p.y-32,34,false,1-k*.5);}
    else if(run.parry>0){const k=1-run.parry/.25;g.save();g.lineCap='round';g.shadowColor='#ff9fc2';g.shadowBlur=12;
      g.strokeStyle='rgba(255,255,255,'+(1-k)+')';g.lineWidth=5*(1-k)+1;g.beginPath();g.arc(p.x+16,p.y-32,28+k*18,-1.25,1.05);g.stroke();
      g.strokeStyle='rgba(255,159,194,'+(.8*(1-k))+')';g.lineWidth=2;g.beginPath();g.arc(p.x+16,p.y-32,34+k*18,-1.15,.95);g.stroke();g.restore();}
    // Singularity Jump: entry portal, runner shrinking in, exit portal with the runner growing out
    if(run.warp){const w=run.warp.t;
      if(w<.9){const r=34*Math.min(1,w/.35)*(w>.75?Math.max(0,1-(w-.75)/.15):1);
        const fr=w<.45?ABF.open[Math.min(6,Math.floor(w/.45*7))]:ABF.loop[Math.floor(t*12)%5];if(!abFrame(g,'jade',fr,p.x+70,p.y-34,r*2.6))drawPortal(g,p.x+70,p.y-34,r,t);}
      if(w>=.45&&w<.6&&actor){const k=(w-.45)/.15;g.save();g.translate(p.x+70*k,p.y-34*k);g.scale(1-k,1-k);g.globalAlpha=1-k*.5;drawRig(g,actor,0,0,BlueRunner.frames.passing,1);g.restore();}
      if(w>=1.9){const k=Math.min(1,(w-1.9)/.3);if(!abFrame(g,'jade',ABF.close[Math.min(6,Math.floor(k*7))],p.x,p.y-34,90*(1-k*.4)))drawPortal(g,p.x,p.y-34,34*(1-k),t);
        if(w<2.05&&actor){const s=Math.min(1,(w-1.9)/.15);g.save();g.translate(p.x,p.y);g.scale(s,s);drawRig(g,actor,0,0,BlueRunner.frames.passing,1);g.restore();}}}
    // Scrap Bomb debris: chunky pieces tumbling off the bottom of the screen
    if(run.debris)for(const [i,d] of run.debris.entries()){g.save();g.translate(d.x,d.y);g.rotate(d.rot);g.globalAlpha=Math.min(1,d.life);
      const r=ABF.debris[(d.k??i)%5],im=AB_IMG.solstice;if(im.naturalWidth){const s=(d.s*2.6)/r[2];g.imageSmoothingEnabled=false;g.drawImage(im,r[0],r[1],r[2],r[3],-r[2]*s/2,-r[3]*s/2,r[2]*s,r[3]*s);}
      else{g.fillStyle=d.c;g.fillRect(-d.s/2,-d.s*.35,d.s,d.s*.7);}g.restore();}
  }
  function drawKatana(g,x,y,ang,alpha){
    g.save();g.globalAlpha*=alpha;g.translate(x,y);g.rotate(ang);
    g.fillStyle='#2a1d14';g.fillRect(-6,-2,11,4);g.fillStyle='#c8a24a';g.fillRect(5,-4,3,8);
    const blade=g.createLinearGradient(8,0,56,0);blade.addColorStop(0,'#ffffff');blade.addColorStop(1,'#ffd6e6');
    g.shadowColor='#ff9fc2';g.shadowBlur=12;g.strokeStyle=blade;g.lineWidth=3;g.lineCap='round';g.beginPath();g.moveTo(8,0);g.quadraticCurveTo(32,-3,56,-7);g.stroke();
    g.shadowBlur=0;g.strokeStyle='rgba(255,199,122,.7)';g.lineWidth=1;g.beginPath();g.moveTo(9,1.5);g.quadraticCurveTo(32,-1.5,55,-5.5);g.stroke();
    g.restore();
  }
  function drawPortal(g,x,y,r,t){
    if(r<=1)return;g.save();
    const halo=g.createRadialGradient(x,y,r*.4,x,y,r*2);halo.addColorStop(0,'rgba(109,248,182,.35)');halo.addColorStop(1,'rgba(109,248,182,0)');
    g.fillStyle=halo;g.beginPath();g.arc(x,y,r*2,0,Math.PI*2);g.fill();
    g.fillStyle='#020304';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    g.lineWidth=3;g.lineCap='round';
    for(let i=0;i<3;i++){g.strokeStyle=i%2?'rgba(170,120,255,.9)':'rgba(109,248,182,.95)';g.beginPath();g.arc(x,y,r*(1+.12*i),t*4+i*2.1,t*4+i*2.1+1.6);g.stroke();}
    g.fillStyle='#ffbd6a';const a=t*6;g.fillRect(x+Math.cos(a)*r-2,y+Math.sin(a)*r-2,4,4);
    g.restore();
  }
  function abilityScreenFx(g,run,reduced){
    const w=g.canvas.width,h=g.canvas.height;g.save();g.setTransform(1,0,0,1,0,0);
    // Overclock: desaturated world with a dark vignette, fading in and out
    if(run.timeSlow>0){const a=Math.min(1,run.timeSlow*3,(5-run.timeSlow)*4);
      g.globalCompositeOperation='saturation';g.globalAlpha=.5*a;g.fillStyle='hsl(0,0%,50%)';g.fillRect(0,0,w,h);
      g.globalCompositeOperation='source-over';g.globalAlpha=a;const v=g.createRadialGradient(w/2,h/2,h*.35,w/2,h/2,w*.7);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(4,18,24,.55)');g.fillStyle=v;g.fillRect(0,0,w,h);g.globalAlpha=1;}
    // Singularity Jump: full-screen hyperspace tunnel
    if(run.warp&&run.warp.t>=.7&&run.warp.t<1.9){const k=run.warp.t-.7,a=Math.min(1,k/.1,(1.2-k)/.1);
      g.globalAlpha=a;g.fillStyle='#05030f';g.fillRect(0,0,w,h);const cx=w/2,cy=h/2,maxR=Math.hypot(w,h)/2;
      if(AB_IMG.jade.naturalWidth){const r=ABF.hyper,z=1+((k*1.4)%1)*.25;g.imageSmoothingEnabled=false;g.drawImage(AB_IMG.jade,r[0],r[1],r[2],r[3],cx-w*z/2,cy-h*z/2,w*z,h*z);}
      const core=g.createRadialGradient(cx,cy,0,cx,cy,90);core.addColorStop(0,'rgba(220,255,240,.9)');core.addColorStop(.3,'rgba(109,248,182,.35)');core.addColorStop(1,'rgba(109,248,182,0)');g.fillStyle=core;g.fillRect(0,0,w,h);
      for(let i=0;i<(reduced?30:90);i++){const ang=i*2.39996,d=(((i*37)%100)/100+k*1.6)%1,r0=d*d*maxR,len=20+d*140;
        g.strokeStyle=['rgba(109,248,182,','rgba(255,189,106,','rgba(255,255,255,','rgba(170,120,255,'][i%4]+(.25+.6*d)+')';g.lineWidth=1+d*2;
        g.beginPath();g.moveTo(cx+Math.cos(ang)*r0,cy+Math.sin(ang)*r0);g.lineTo(cx+Math.cos(ang)*(r0+len),cy+Math.sin(ang)*(r0+len));g.stroke();}
      g.globalAlpha=1;}
    // Scrap Bomb: big foreground bomb, fuse, impact frames, shockwave
    if(run.bomb){const b=run.bomb.t,cx=w/2,cy=h*.47,R=h*.2;
      if(b<1.45){g.fillStyle='rgba(0,0,0,'+Math.min(.5,b*1.5)+')';g.fillRect(0,0,w,h);
        const k=Math.min(1,b/.6),e=1-Math.pow(1-k,3),y=-R*1.5+(cy+R*1.5)*e+(k>=1?0:0),bounce=b>.6&&b<.75?Math.sin((b-.6)/.15*Math.PI)*-8:0;
        const shake=b>.6&&!reduced?((b-.6)/.85)*7:0,sx=(Math.random()-.5)*shake,sy=(Math.random()-.5)*shake;
        const bf=b<.6?0:b<.9?2:b<1.2?3:4;if(!abFrame(g,'solstice',ABF.bomb[bf],cx+sx,y+bounce+sy,R*2.5*(.6+.4*e),true))drawBomb(g,cx+sx,y+bounce+sy,R*(.6+.4*e),Math.max(0,(b-.6)/.85),b);}
      else{const f=b-1.45;
        if(f<.07){g.fillStyle='rgba(255,255,255,.55)';g.fillRect(0,0,w,h);}
        else if(f<.14){g.fillStyle='#ff1e2d';g.fillRect(0,0,w,h);starburst(g,cx,cy,R*1.7,'#000');}
        else if(f<.21){g.fillStyle='#000';g.fillRect(0,0,w,h);starburst(g,cx,cy,R*1.7,'#fff');}
        else if(f<.28){g.fillStyle='#ff1e2d';g.fillRect(0,0,w,h);starburst(g,cx,cy,R*1.4,'#000');}
        else{const k=Math.min(1,(f-.28)/.37);abFrame(g,'solstice',ABF.boom[Math.min(4,1+Math.floor(k*4))],cx,cy,w*.5,false,1-k*.6);g.strokeStyle='rgba(255,206,107,'+(1-k)+')';g.lineWidth=10*(1-k)+2;g.beginPath();g.arc(cx,cy,R+k*w*.7,0,Math.PI*2);g.stroke();
          g.strokeStyle='rgba(255,121,148,'+(.7*(1-k))+')';g.lineWidth=4;g.beginPath();g.arc(cx,cy,R*.6+k*w*.55,0,Math.PI*2);g.stroke();}}}
    g.restore();
  }
  function starburst(g,x,y,R,c){g.fillStyle=c;g.beginPath();for(let i=0;i<32;i++){const a=i/32*Math.PI*2,r=i%2?R*.42:R*(.85+((i*7)%5)/20);g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}g.closePath();g.fill();}
  function drawBomb(g,x,y,R,fuse,t){
    g.save();g.translate(x,y);
    g.fillStyle='#2a2420';for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2;g.beginPath();g.moveTo(Math.cos(a-.18)*R*.92,Math.sin(a-.18)*R*.92);g.lineTo(Math.cos(a)*R*1.32,Math.sin(a)*R*1.32);g.lineTo(Math.cos(a+.18)*R*.92,Math.sin(a+.18)*R*.92);g.fill();}
    const body=g.createRadialGradient(-R*.35,-R*.35,R*.1,0,0,R);body.addColorStop(0,'#8a6244');body.addColorStop(.6,'#4a3424');body.addColorStop(1,'#1d1510');
    g.fillStyle=body;g.beginPath();g.arc(0,0,R,0,Math.PI*2);g.fill();
    g.save();g.beginPath();g.arc(0,0,R,0,Math.PI*2);g.clip();
    g.fillStyle='#ffce3a';g.fillRect(-R,-R*.16,R*2,R*.32);g.fillStyle='#111';for(let i=-6;i<6;i++){g.beginPath();g.moveTo(i*R*.25,-R*.16);g.lineTo(i*R*.25+R*.13,-R*.16);g.lineTo(i*R*.25+R*.03,R*.16);g.lineTo(i*R*.25-R*.1,R*.16);g.fill();}
    g.restore();
    g.fillStyle='#b9a58c';for(let i=0;i<10;i++){const a=i/10*Math.PI*2;g.beginPath();g.arc(Math.cos(a)*R*.78,Math.sin(a)*R*.78,R*.04,0,Math.PI*2);g.fill();}
    g.strokeStyle='rgba(225,30,40,.85)';g.lineWidth=R*.13;g.lineCap='round';g.beginPath();g.moveTo(-R*.45,-R*.6);g.lineTo(R*.2,R*.05);g.moveTo(R*.15,-R*.62);g.lineTo(-R*.4,R*.02);g.stroke();
    g.fillStyle='#3a3f45';g.fillRect(-R*.2,-R*1.12,R*.4,R*.22);
    const fx=R*.45,fy=-R*1.45,len=1-fuse;g.strokeStyle='#b8915a';g.lineWidth=R*.07;g.beginPath();g.moveTo(0,-R*1.1);
    g.quadraticCurveTo(R*.1,-R*1.5,fx*len,-R*1.1+(fy+R*1.1)*len);g.stroke();
    if(fuse>0||t>.6){const sx=fx*len,sy=-R*1.1+(fy+R*1.1)*len;g.fillStyle='#fff6c8';g.shadowColor='#ffce3a';g.shadowBlur=18;
      for(let i=0;i<6;i++){const a=Math.random()*Math.PI*2,r=R*(.05+Math.random()*.14);g.fillRect(sx+Math.cos(a)*r-2,sy+Math.sin(a)*r-2,4,4);}}
    g.restore();
  }
  // Patient lost: a red skull pops up over them, glows, then cracks and fades (matches the heart break).
  function skull(g,x,y,k){
    const pop=Math.min(1,k*5),s=13*(.6+.4*pop),crack=Math.max(0,(k-.35)/.65);
    g.save();g.globalAlpha=1-Math.max(0,(k-.6)/.4);g.translate(x,y);
    g.fillStyle='#ff3b4f';g.shadowColor='#ff2b3a';g.shadowBlur=12;
    g.beginPath();g.arc(0,0,s,Math.PI*.95,Math.PI*.05);g.lineTo(s*.62,s*.95);g.lineTo(-s*.62,s*.95);g.closePath();g.fill();
    g.shadowBlur=0;g.fillStyle='#14060a';
    g.beginPath();g.arc(-s*.4,s*.05,s*.27,0,Math.PI*2);g.arc(s*.4,s*.05,s*.27,0,Math.PI*2);g.fill();
    g.beginPath();g.moveTo(0,s*.35);g.lineTo(-s*.12,s*.58);g.lineTo(s*.12,s*.58);g.closePath();g.fill();
    for(const t of [-.3,0,.3])g.fillRect(s*t-1,s*.72,2,s*.25);
    if(crack>0){g.strokeStyle='#14060a';g.lineWidth=2;g.beginPath();g.moveTo(s*.1,-s);g.lineTo(-s*.05,-s*.55*crack);g.lineTo(s*.15,-s*.2*crack);g.stroke();}
    g.restore();
  }
  function heartBreak(g,x,y,k){
    const s=11, crack=Math.min(1,k*3), apart=Math.max(0,(k-.3)/.7);
    g.save();g.globalAlpha=1-Math.max(0,(k-.55)/.45);
    for(const side of [-1,1]){
      g.save();g.translate(x+side*apart*10,y+apart*apart*26);g.rotate(side*apart*.6);
      g.beginPath();g.moveTo(0,s*.35);g.bezierCurveTo(side*s*.1,-s*.1,side*s*1.1,-s*.35,side*s*.95,s*.25);
      g.lineTo(0,s*1.25);g.lineTo(s*.12*crack,s*.75);g.lineTo(-s*.1*crack,s*.55);g.closePath();
      g.fillStyle='#ff3b4f';g.shadowColor='#ff2b3a';g.shadowBlur=10;g.fill();g.restore();
    }
    g.restore();
  }
  return {art,street,machines,boostIcon,portrait,outfit,model,paint,drawPatient,menuRunner,menuHeli};
})();
