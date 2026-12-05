// All responder portraits and outfits are sampled from the approved board.
window.BlueScene = (() => {
  const C = NeonCore, art = new Image(), street = new Image();
  art.src = 'assets/character-board.png'; street.src = 'assets/campaign-atlas.png';
  const machines=new Image(); machines.src='assets/machines.png';
  const machineFrames=new Map();
  const ready = img => img.complete && img.naturalWidth > 0;
  const sprites = new Map();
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
    const body = sprite(suit?.sprite || character.sprite);
    // These two suits cover the whole head. The other cuts leave the wearer's face visible.
    if (!body || !suit?.sprite || suit.character === character.id || ['night','retro'].includes(suit.id)) return body;
    const key = character.id + '/' + suit.id;
    if (fittedSuits.has(key)) return fittedSuits.get(key);
    const head = sprite(character.sprite);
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
      g.fillStyle=col;g.font='bold 16px monospace';g.fillText('!',sx-3,sy-8);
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
    g.fillStyle='#332747';g.textAlign='center';g.font='bold '+Math.round(size*.63)+'px monospace';g.fillText('K',x,y+size*.22);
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
      g.fillStyle='#9cfff3';g.textAlign='center';g.font='bold 11px monospace';g.fillText('×2',x,y+25);
    }
    g.restore();
  }
  function civilian(g,x,down,floor=C.FLOOR) {
    g.save();g.translate(Math.round(x),floor);
    if(down){
      const blocks=[[-23,-5,46,3,'#91abbb'],[-18,-3,4,3,'#52637b'],[13,-3,4,3,'#52637b'],
        [-20,-13,12,8,'#e3b69f'],[-21,-15,9,4,'#4d3b53'],[-8,-15,14,10,'#9c779e'],
        [-3,-12,22,7,'#a4b9b5'],[3,-10,4,3,'#edc6bb'],[13,-7,8,3,'#525a73']];
      for(const [dx,y,w,h,col] of blocks){g.fillStyle=col;g.fillRect(dx,y,w,h);}
      g.restore();return;
    }
    for(const [dx,y,w,h,col] of [[-6,-43,13,13,'#deb8a9'],[-6,-45,14,5,'#473749'],[-9,-30,19,21,'#b592ba'],[-8,-10,6,10,'#595671'],[4,-10,5,10,'#595671'],[-8,-25,19,3,'#dfd3de']]) {g.fillStyle=col;g.fillRect(dx,y,w,h);}
    g.restore();
  }
  function paint(can,run,profile,t,hold,label){
    const g=can.getContext('2d');const width=can.width;const theme=C.stages[run.stageIndex];
    g.imageSmoothingEnabled=false;panorama(g,width,run,profile,t);
    const camera=width<700?85:0;g.save();g.translate(-camera,0);
    for(const platform of run.course.platforms)deck(g,platform,theme,run.stageIndex);
    for(const item of run.course.pickups)if(!item.taken && item.x>camera-42 && item.x<width+camera+42)pickup(g,item,t,profile.reduced);
    run.course.hazards.forEach(h=>{hazard(g,h,run);if(h.civilian&&!h.pending)civilian(g,h.civilianX,false);});
    if(run.door) {
      const x=run.door.x;g.fillStyle='#081e27';g.fillRect(x-18,C.FLOOR-75,36,75);g.strokeStyle='#87e6db';g.lineWidth=3;g.strokeRect(x-18,C.FLOOR-75,36,75);
      g.fillStyle='#87e6db';g.font='bold 21px monospace';g.fillText('◇',x-7,C.FLOOR-42);
    }
    const finishX=run.player.x+(run.finish-run.distance)/C.METRES_PER_PIXEL;
    if(finishX<width+camera+65){
      g.fillStyle='#091e32';g.fillRect(finishX-5,C.FLOOR-122,10,122);
      g.fillStyle=theme.accent;g.fillRect(finishX-4,C.FLOOR-122,2,122);
      for(let row=0;row<3;row++)for(let col=0;col<6;col++){
        g.fillStyle=(row+col)%2?'#203045':'#d9fff0';g.fillRect(finishX+col*8,C.FLOOR-122+row*8,8,8);
      }
    }
    if(run.patient && run.patient.x<=run.player.x+800){
      const p=run.patient; const col=p.heavy?'#ff858d':'#ffe196';civilian(g,p.x,true,p.y);
      g.textAlign='center';g.font='bold 13px sans-serif';
      const text=label+' '+Math.ceil(p.time)+'s',w=g.measureText(text).width+16;
      g.fillStyle='#151b2b';g.fillRect(p.x-w/2,p.y-73,w,23);g.fillStyle=col;g.fillRect(p.x-w/2,p.y-75,w,2);
      g.fillText(text,p.x,p.y-57);g.font='bold 22px monospace';g.fillText('!',p.x,p.y-30);
    }
    const c=C.CHARACTERS.find(a=>a.id===profile.selected);
    const s=C.SKINS.find(a=>a.id===profile.equipped[c.id]);
    for(const shot of run.course.shots){
      g.save();g.shadowColor='#ff8456';g.shadowBlur=9;line(g,shot.x-shot.vx*.04,shot.y-shot.vy*.04,shot.x,shot.y,'#ff956e',4);line(g,shot.x-shot.vx*.024,shot.y-shot.vy*.024,shot.x,shot.y,'#fff3cc',2);g.restore();
    }
    const p=run.player, moving=run.velocity>12;
    const img=outfit(c,s);
    const step=Math.sin(run.stride*.097), bob=p.grounded&&moving?Math.abs(step)*3:0;
    g.fillStyle='#090c185a';g.beginPath();g.ellipse(p.x,p.support?.y||C.FLOOR,18,3,0,0,Math.PI*2);g.fill();
    if(run.boost>0||run.dashTime>0){
      g.save();
      if(run.boost>0){
        const flame=g.createLinearGradient(p.x-112,0,p.x-8,0);
        flame.addColorStop(0,'#37e6f200');flame.addColorStop(.62,'#2ff5dbb8');flame.addColorStop(1,'#fff3a5');
        g.fillStyle=flame;
        for(const [dy,length] of [[-39,89],[-29,112],[-19,64]]){
          g.beginPath();g.moveTo(p.x-8,p.y+dy-6);g.lineTo(p.x-length,p.y+dy+1);g.lineTo(p.x-8,p.y+dy+7);g.fill();
        }
      }
      if(!profile.reduced)for(let i=3;i>0;i--){g.globalAlpha=.45/i;model(g,img,p.x-13*i,p.y-bob,61);}
      g.restore();
    }
    g.save();g.translate(p.x,p.y-bob);g.scale(run.facing,1);
    g.rotate(run.dashTime>0?.12:p.grounded&&moving?step*.035:0);
    if(run.protection>.1 && run.stun>0)g.globalAlpha=.72;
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
    if(!profile.reduced){
      for(const e of run.course.effects){g.globalAlpha=Math.min(1,e.ttl*3);g.fillStyle=e.color;g.fillRect(e.x,e.y,3,2);}g.globalAlpha=1;
      if(run.boost>0)for(let i=0;i<12;i++){
        const x=(width+180-(run.time*520+i*139)%(width+180));
        line(g,x,56+(i*67)%291,x+55+i%36,56+(i*67)%291,'#a7fff38c');
      }
    }
    g.restore();
  }
  return {art,street,machines,boostIcon,portrait,outfit,model,paint};
})();
