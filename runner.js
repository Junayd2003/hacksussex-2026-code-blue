// Landmarks in the original character-board crops. The neck contour separates
// hair and jaw from the collar so the face can stay level as the trunk reclines.
window.BlueRunner = (() => {
  const cuts = {
    rian: {neck:[72,63],hip:[65,98],hem:103,boot:[69,116,28,13],seam:[[0,55],[32,55],[53,52],[61,57],[68,59],[77,68],[98,68],[120,62]]},
    kai: {neck:[64,63],hip:[60,97],hem:101,boot:[63,115,27,13],seam:[[0,49],[29,49],[44,52],[50,58],[59,61],[70,69],[88,69],[119,56]]},
    el: {neck:[53,61],hip:[49,95],hem:100,boot:[49,112,25,13],seam:[[0,50],[18,57],[29,59],[40,58],[47,59],[58,65],[77,65],[119,54]]},
    mako: {neck:[74,69],hip:[69,101],hem:109,boot:[72,120,30,15],seam:[[0,46],[31,48],[45,49],[55,53],[63,59],[68,65],[77,72],[86,79],[104,80],[132,66]]},
    unit_rian:{neck:[80,65],hip:[70,102],hem:107,boot:[82,127,25,13],seam:[[0,57],[47,57],[56,60],[67,61],[78,65],[89,70],[105,70],[123,62],[144,60]]},
    unit_kai:{neck:[74,65],hip:[64,102],hem:107,boot:[76,127,25,13],seam:[[0,54],[41,54],[50,60],[61,61],[72,65],[83,70],[99,70],[117,62],[144,60]]},
    unit_el:{neck:[80,65],hip:[70,102],hem:107,boot:[82,127,25,13],seam:[[0,62],[47,62],[56,60],[67,61],[78,65],[89,70],[105,70],[123,62],[144,60]]},
    unit_mako:{neck:[74,73],hip:[64,102],hem:107,boot:[76,127,25,13],seam:[[0,48],[41,48],[50,60],[61,61],[72,65],[83,78],[99,78],[117,62],[144,60]]},
    night: {neck:[60,59],hip:[54,94],hem:99,boot:[60,111,23,11],seam:[[0,49],[25,52],[39,57],[51,60],[63,61],[73,59],[97,58]]},
    street: {neck:[60,58],hip:[57,95],hem:97,boot:[63,112,24,12],seam:[[0,46],[21,49],[35,48],[45,52],[52,56],[60,61],[79,62],[109,52]]},
    security: {neck:[56,59],hip:[52,96],hem:100,boot:[57,111,21,13],seam:[[0,46],[15,50],[28,48],[37,51],[48,55],[59,62],[76,62],[99,52]]},
    replicant: {neck:[54,59],hip:[51,95],hem:99,boot:[57,112,21,12],seam:[[0,50],[20,56],[34,56],[42,54],[49,58],[58,62],[75,61],[99,52]]},
    retro: {neck:[52,58],hip:[49,94],hem:100,boot:[55,111,23,12],seam:[[0,45],[17,47],[31,46],[40,52],[45,55],[55,59],[70,61],[100,53]]}
  };
  // The pack hangs from the shoulder strap. The near arm swings separately
  // so neither the glove nor the pack is pinned to the rotating coat hem.
  const gear={
    unit_rian:{pack:[[0,60],[53,61],[54,69],[47,78],[45,90],[49,107],[0,110]],strap:[49,69],arm:[[52,67],[59,65],[68,67],[75,71],[75,81],[71,87],[68,93],[71,100],[67,105],[58,106],[52,102],[51,99],[46,94],[46,85],[47,76]],shoulder:[62,73]},
    unit_kai:{pack:[[0,60],[47,61],[48,69],[41,78],[39,90],[43,107],[0,110]],strap:[43,69],arm:[[46,67],[53,65],[62,67],[69,71],[69,81],[65,87],[62,93],[65,100],[61,105],[52,106],[46,102],[45,99],[40,94],[40,85],[41,76]],shoulder:[56,73]},
    unit_el:{pack:[[0,60],[53,61],[54,69],[47,78],[45,90],[49,107],[0,110]],strap:[49,69],arm:[[52,67],[59,65],[68,67],[75,71],[75,81],[71,87],[68,93],[71,100],[67,105],[58,106],[52,102],[51,99],[46,94],[46,85],[47,76]],shoulder:[62,73]},
    unit_mako:{pack:[[0,60],[47,61],[48,69],[41,78],[39,90],[43,107],[0,110]],strap:[43,69],arm:[[46,67],[53,65],[62,67],[69,71],[69,81],[65,87],[62,93],[65,100],[61,105],[52,106],[46,102],[45,99],[40,94],[40,85],[41,76]],shoulder:[56,73]},
    night:{pack:[[0,54],[34,54],[42,59],[29,72],[27,93],[26,108],[0,112]],strap:[29,62],arm:[[39,60],[49,60],[50,67],[44,77],[36,82],[34,92],[39,94],[33,100],[22,97],[22,84],[29,68]],shoulder:[41,63]},
    street:{pack:[[0,54],[37,54],[34,62],[29,70],[28,88],[29,98],[27,108],[0,110]],strap:[30,60],arm:[[39,61],[49,60],[51,66],[49,75],[45,79],[41,83],[43,94],[38,100],[28,99],[24,93],[26,82],[28,73]],shoulder:[42,65]},
    security:{pack:[[0,57],[26,56],[28,62],[23,71],[24,88],[25,96],[24,109],[0,109]],strap:[22,62],arm:[[34,60],[46,61],[49,68],[46,77],[36,82],[37,93],[33,99],[23,99],[20,93],[22,78],[25,70]],shoulder:[39,66]},
    replicant:{pack:[[0,57],[27,56],[28,62],[22,73],[23,89],[24,96],[22,109],[0,110]],strap:[22,62],arm:[[32,60],[43,61],[46,68],[44,75],[35,81],[36,94],[31,99],[22,98],[20,94],[22,77],[25,68]],shoulder:[38,66]},
    retro:{pack:[[0,52],[30,53],[30,60],[23,72],[23,88],[25,96],[23,109],[0,110]],strap:[24,59],arm:[[32,60],[43,61],[48,66],[46,75],[36,81],[36,92],[32,98],[22,98],[18,91],[20,77]],shoulder:[37,64]}
  };
  function liftLayer(base,outline) {
    const layer=canvas(base.width,base.height),g=layer.getContext('2d');
    polygon(g,outline,'white');g.globalCompositeOperation='source-in';g.drawImage(base,0,0);
    const ctx=base.getContext('2d');ctx.save();ctx.globalCompositeOperation='destination-out';
    polygon(ctx,outline,'white');ctx.restore();return layer;
  }
  function canvas(w,h) {
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  function polygon(g,points,colour) {
    g.beginPath();g.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
    g.closePath();g.fillStyle=colour;g.fill();
  }
  function texture(img,cut,isHead) {
    const out=canvas(img.width,img.height),g=out.getContext('2d');
    polygon(g,[[0,0],[img.width,0],...cut.seam.slice().reverse()],'#fff');
    g.globalCompositeOperation=isHead?'source-in':'source-out';
    g.drawImage(img,0,0);
    if(!isHead)g.clearRect(0,cut.hem,out.width,out.height-cut.hem);
    return out;
  }
  function rect(g,x,y,w,h,colour){g.fillStyle=colour;g.fillRect(x,y,w,h);}
  const palettes={
    base:['#152333','#344b61','#506b80','#8599a3'],night:['#211c2d','#392d45','#57465c','#af5487'],
    street:['#49323b','#876043','#bf8549','#e2b266'],security:['#38394a','#666474','#aaa9b9','#d3d2d9'],
    replicant:['#3a3449','#625270','#a08ba9','#d4bcce'],retro:['#252529','#515156','#a4a3a9','#d9d8d9']
  };
  const trouserCuts={
    night:[[62,96,10,12],[66,105,8,9]],street:[[66,95,11,13],[68,106,8,9]],
    security:[[57,96,11,12],[60,107,8,9]],replicant:[[57,96,11,12],[60,106,8,9]],
    retro:[[55,94,11,12],[59,106,8,9]]
  };
  function fabric(g,r,index,far) {
    g.save();g.clip();g.globalAlpha*=far?.77:1;
    g.drawImage(r.body,...r.fabric[index],-3,-1,6,12);g.restore();
  }
  function build(character,suit,getSprite){
    const medic=suit.id==='base',bodyId=medic?'unit_'+character.id:suit.id;
    const closed=suit.id==='night'||suit.id==='retro';
    const headId=!medic && !closed && suit.character!==character.id?character.id:bodyId;
    const body=getSprite(bodyId),head=getSprite(headId);
    if(!body||!head)return null;
    const cut=cuts[bodyId],faceCut=cuts[headId];
    const rig={medic,palette:palettes[suit.id],body,cut,faceCut,
      face:texture(head,faceCut,true),faceScale:62/head.height,
      jacket:texture(body,cut,false),bodyScale:62/body.height};
    rig.fabric=medic?[[cut.boot[0],cut.hip[1],10,12],[cut.boot[0]+2,cut.boot[1]-8,8,9]]:trouserCuts[bodyId];
    rig.gear=gear[bodyId];rig.arm=liftLayer(rig.jacket,rig.gear.arm);rig.pack=liftLayer(rig.jacket,rig.gear.pack);
    return rig;
  }
  // Solve a two-link limb to its ankle or palm. Both bone lengths are constant.
  function joint(x,y,tx,ty,a,b,bend) {
    const dx=tx-x,dy=ty-y,dist=Math.hypot(dx,dy)||.01;
    const reach=Math.min(dist,a+b-.01),cx=(reach*reach+a*a-b*b)/(2*reach);
    const cy=Math.sqrt(Math.max(0,a*a-cx*cx))*bend;
    return [x+(dx*cx+dy*cy)/dist,y+(dy*cx-dx*cy)/dist];
  }
  function bone(g,from,to,draw){
    g.save();g.translate(...from);g.rotate(Math.atan2(to[1]-from[1],to[0]-from[0])-Math.PI/2);
    draw();g.restore();
  }
  function leg(g,r,hip,ankle,far,roll) {
    const knee=joint(...hip,...ankle,10.3,10.3,1);
    const [edge,dark,panel,hi]=r.palette;
    bone(g,hip,knee,()=>{
      polygon(g,[[-3,-2],[3,-2],[4,3],[3,9],[2,12],[-3,12],[-4,5]],edge);
      polygon(g,[[-2,-1],[2,-1],[3,3],[1,10],[-2,9],[-3,5]],far?dark:panel);
      rect(g,-2,1,2,6,dark);if(!far)rect(g,1,3,2,3,hi);
      fabric(g,r,0,far);
    });
    bone(g,knee,ankle,()=>{
      polygon(g,[[-3,-2],[3,-2],[3,4],[2,11],[-2,11],[-3,7]],edge);
      polygon(g,[[-2,0],[2,0],[2,4],[0,9],[-2,8]],far?dark:panel);
      rect(g,-2,0,4,2,dark);if(!far)rect(g,1,3,1,3,hi);
      fabric(g,r,1,far);
    });
    g.save();g.translate(...ankle);g.rotate(roll);
    const [x,y,w,h]=r.cut.boot,s=r.bodyScale;
    g.drawImage(r.body,x,y,w,h,-3,3-h*s,w*s,h*s);
    g.restore();
  }
  const mix=(a,b,t)=>a+(b-a)*t;
  function pose(g,r,x,y,step,slide,facing=1,dash=false) {
    if(!r)return;
    const gait=step*(1-slide);
    const hip=[-5*slide,-19+9.5*slide];
    const lean=mix(dash?.18:.08+gait*.035,-1.14,slide);
    const cs=Math.cos(lean),sn=Math.sin(lean);
    const onTrunk=(x,y)=>[hip[0]+x*cs-y*sn,hip[1]+x*sn+y*cs];
    g.save();g.translate(x,y);g.scale(facing,1);g.imageSmoothingEnabled=false;
    for(const far of [true,false]){
      const side=far?-1:1;
      const foot=[mix(side*(3+step*7.3),far?1.5:14.5,slide),
        mix(-3-Math.max(0,-side*step)*4,-3,slide)];
      leg(g,r,hip,foot,far,mix(side*gait*.22-(far?.09:0),far?.04:-.13,slide));
    }
    function equipment(img,anchor,angle) {
      const s=r.bodyScale;
      const mount=onTrunk((anchor[0]-r.cut.hip[0])*s,(anchor[1]-r.cut.hip[1])*s);
      g.save();g.translate(...mount);g.rotate(angle);
      g.drawImage(img,-anchor[0]*s,-anchor[1]*s,img.width*s,img.height*s);g.restore();
    }
    equipment(r.pack,r.gear.strap,mix(lean,1.56,slide));
    g.save();g.translate(...hip);g.rotate(lean);
    const [px,py]=r.cut.hip,scale=r.bodyScale;
    g.drawImage(r.jacket,-px*scale,-py*scale,r.jacket.width*scale,r.jacket.height*scale);
    g.restore();
    const neck=onTrunk((r.cut.neck[0]-px)*scale,(r.cut.neck[1]-py)*scale);
    g.save();g.translate(...neck);g.rotate(mix(.035+gait*.018,-.04,slide));
    const s=r.faceScale;
    g.drawImage(r.face,-r.faceCut.neck[0]*s,-r.faceCut.neck[1]*s,r.face.width*s,r.face.height*s);
    g.restore();
    equipment(r.arm,r.gear.shoulder,mix(lean-gait*.12,.87,slide));
    g.restore();
  }
  function preview(r){
    const c=canvas(128,132),g=c.getContext('2d');
    g.scale(2,2);pose(g,r,32,64,.72,0);return c;
  }
  return {build,pose,preview};
})();
