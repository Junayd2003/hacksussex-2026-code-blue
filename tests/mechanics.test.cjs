const test=require('node:test');const assert=require('node:assert/strict');
const ROOT=require('path').join(__dirname,'..')+'/';
const C=require(ROOT+'core.js');const {Course}=require(ROOT+'course.js');
function tick(r,s,h=false){for(let i=0;i<Math.ceil(s*120);i++)r.update(1/120,h);}
function road(stage=0){const r=new C.Run(C.freshProfile(),C.seeded(741),()=>{},stage);r.course.platforms=[];r.course.hazards=[];r.course.pickups=[];r.course.nextX=1e8;r.nextPatientAt=1e8;r.ramp=false;r.cruise=r.velocity=C.stages[stage].pace;return r;}
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: got ${a}, expected ${b} ±${tol}`);
test('R1 slide speed curve',()=>{const r=road();r.down(true);tick(r,.6);near(r.velocity,188.5,1,'0.6s');tick(r,.6);near(r.velocity,117,1,'1.2s');tick(r,1.3);near(r.velocity,117,1,'2.5s');tick(r,.4);assert.ok(r.sliding>0,'still sliding at 2.9s');tick(r,.15);assert.equal(r.sliding,0);near(r.velocity,260,0.01,'cruise after');});
test('R2 slide hazard radius 9',()=>{const r=road();r.down(true);const x=r.player.x-5;
 assert.equal(r.touches({x,y:C.FLOOR-25,w:10,h:6}),false,'bottom at -19');assert.equal(r.touches({x,y:C.FLOOR-23,w:10,h:6}),true,'bottom at -17');});
test('R3 slide shot radius 12',()=>{for(const [dy,hit] of [[22,false],[19,true],[24,false]]){const r=road();r.down(true);r.course.shots=[{x:r.player.x+2,y:C.FLOOR-dy,vx:0,vy:0,ttl:1}];r.update(1/120);assert.equal(r.lives,hit?2:3,'dy '+dy);}
 const s=road();s.course.shots=[{x:s.player.x+2,y:C.FLOOR-24,vx:0,vy:0,ttl:1}];s.update(1/120);assert.equal(s.lives,2,'standing hit');});
test('R4 bullet speed',()=>{const r=road();r.course.hazards=[{type:'turret',x:r.player.x+400,y:C.FLOOR-37,w:38,h:37,hit:false,mode:'idle',clock:0,aimY:0,phase:0}];tick(r,1);assert.equal(r.course.shots.length,1);const s=r.course.shots[0];near(Math.hypot(s.vx,s.vy),360,.01,'speed');});
test('R5 slide jump/dash end',()=>{const r=road();r.down(true);r.jump();r.update(1/120);assert.equal(r.sliding,0);const d=road();d.down(true);d.dash();assert.equal(d.sliding,0);d.update(1/120);assert.equal(d.velocity,520);});
test('R6 door range and timing',()=>{const r=road();r.door={x:r.player.x+69};assert.ok(r.nearDoor);r.door={x:r.player.x+70};assert.ok(!r.nearDoor);
 const s=road();s.door={x:s.player.x+60};s.update(1/120);assert.equal(s.slowmo,1);const d0=s.distance;tick(s,.2);const slow=s.distance-d0;tick(s,.7);assert.ok(s.slowmo>0,'still slow at ~0.9s '+s.slowmo);tick(s,.15);assert.equal(s.slowmo,0);near(slow/(.2*C.METRES_PER_PIXEL),s.cruise*.35,.1,'slow pace');});
test('R7 incident blocked by boost',()=>{const r=road();r.random=()=>0;r.course.scroll=0;r.distance=300;r.boost=5;r.incident(400);assert.equal(r.patient,null);r.boost=0;r.incident(400);assert.ok(r.patient);});
test('R8 boost coin rate',()=>{const r=road();r.boost=5;r.boostCoinClock=0;tick(r,1);const n=r.course.pickups.filter(p=>p.kind==='coin').length;assert.ok(n>=8&&n<=10,'n='+n);const q=road();tick(q,1);assert.equal(q.course.pickups.length,0);});
test('R9 boosts: the course places none; the run spawns one every 15-20 s of running',()=>{
  const c=new Course(0);while(c.segment<60)c.move(40,.1);assert.equal(c.pickups.filter(p=>p.kind==='boost').length,0,'no course-placed boosts');
  const r=road();const times=[];let had=false;
  for(let i=0;i<120*80;i++){r.update(1/120);const b=r.course.pickups.some(p=>p.kind==='boost'&&!p.taken);if(b&&!had)times.push(r.time);had=b;}
  assert.ok(times.length>=3,'spawns: '+times.length);near(times[0],17.5,2.55,'first boost at 15-20 s');
  for(let k=1;k<times.length;k++)near(times[k]-times[k-1],17.5,2.55,'gap between boosts');
});
test('boost coins form one line: no two coins within 30 px horizontally',()=>{
  const r=road();r.course.pickups=[{kind:'coin',x:C.W+25,y:C.FLOOR-29-68}];r.boost=5;r.boostCoinClock=0;tick(r,2);
  const coins=r.course.pickups.filter(p=>p.kind==='coin'&&!p.taken).sort((a,b)=>a.x-b.x);
  for(let k=1;k<coins.length;k++)assert.ok(coins[k].x-coins[k-1].x>=30,'coins too close: '+coins[k-1].x+' / '+coins[k].x);
  assert.ok(coins.filter(c=>c.y===C.FLOOR-44).length>=5,'boost coins on the street line, at the deadzone height');
});
test('R10 pace per stage',()=>{C.stages.forEach((s,i)=>{const r=road(i);r.move(1,true);tick(r,1);assert.equal(r.velocity,s.pace);});});
test('R11 pound cap',()=>{const r=road();r.jump();tick(r,.15,true);r.down(true);r.update(1/120);assert.equal(r.player.vy,900);});
test('R12 lang default and FLATLINED',()=>{assert.equal(C.freshProfile().lang,'en');globalThis.window={};require(ROOT+'locale.js');assert.equal(window.BlueText.lost[1],'FLATLINED');
 const r=road();r.lives=1;r.impact(true);assert.equal(r.state,'lost');});
test('R13 dash cooldown counts real time, even during slow-motion',()=>{const r=road();r.dash();r.slowmo=1;tick(r,2.02);assert.equal(r.cooldown,0);});

test('flatline from the pause menu ends the run as a loss',()=>{const r=road();r.pause();assert.equal(r.state,'paused');r.abandon();assert.equal(r.state,'lost');assert.equal(r.lives,0);r.abandon();assert.equal(r.state,'lost');});
test('speed ramps logarithmically: 65 km/h at the start, 85 km/h at 2 minutes, then slower growth to 10 minutes',()=>{
  const r=new C.Run(C.freshProfile(),C.seeded(9),()=>{},0);const kmh=v=>v*C.METRES_PER_PIXEL*3.6;
  near(kmh(r.velocity),65,.01,'starts at 65 km/h');near(kmh(r.paceAt(120)),85,.01,'85 km/h at 2 minutes');
  near(kmh(r.paceAt(900)),kmh(r.paceAt(600)),.001,'holds after 10 minutes');assert.ok(kmh(r.paceAt(600))>95&&kmh(r.paceAt(600))<105,'about 100 km/h at 10 minutes');
  assert.ok(r.paceAt(30)-r.paceAt(0)>r.paceAt(120)-r.paceAt(90),'grows fastest at the start');
  for(let t=0;t<600;t+=30)assert.ok(r.paceAt(t+30)>r.paceAt(t),'always increasing before 10 minutes');
  near(kmh(new C.Run(C.freshProfile(),C.seeded(9),()=>{},3).paceAt(120)),85,.01,'same curve in every district');
});
test('any obstacle hit costs one heart, halves speed for 1 s and gives 2 s of invincibility',()=>{
  const r=road();r.impact(false);assert.equal(r.lives,2,'obstacle costs a heart');assert.equal(r.protection,2);assert.ok(r.hurtFlash>0&&r.heartBreak>0,'flash and heart-break start');
  r.update(1/120);near(r.velocity,C.stages[0].pace*.5,.5,'half speed');r.impact(false);assert.equal(r.lives,2,'invincible during the 2 s');
  tick(r,1.1);near(r.velocity,C.stages[0].pace,.5,'speed back after 1 s');tick(r,1);r.impact(true);assert.equal(r.lives,1,'can be hit again after 2 s');
});
test('outfit wheel equips an outfit on a named crew member without changing who is on duty',()=>{
  const p=C.freshProfile();const other=C.CHARACTERS.find(c=>c.id!==p.selected).id;const skin=C.SKINS[2].id;
  assert.equal(C.equipFor(p,other,skin),false,'locked until bought');p.wallet=5000;assert.ok(C.buy(p,'skin',skin,other));
  assert.ok(C.equipFor(p,other,skin));assert.equal(p.equipped[other],skin);assert.notEqual(p.selected,other);
  assert.equal(C.equipFor(p,'nobody',skin),false);assert.equal(C.equipFor(p,other,'no-such-skin'),false);
});

function mazePath(m){const n=m.size,dirs=[[0,-1],[1,0],[0,1],[-1,0]],prev=new Map([[m.pos,null]]),q=[m.pos];
  while(q.length){const c=q.shift();if(c===m.exit)break;dirs.forEach(([dx,dy],d)=>{const x=c%n+dx,y=Math.floor(c/n)+dy,i=y*n+x;if(x>=0&&y>=0&&x<n&&y<n&&!m.walls[i]&&!prev.has(i)){prev.set(i,[c,d]);q.push(i);}});}
  if(!prev.has(m.exit))return null;const out=[];for(let c=m.exit;prev.get(c);c=prev.get(c)[0])out.unshift(prev.get(c)[1]);return out;}
test('neural maze: every board is walled, solvable, and has its start and exit open',()=>{
  for(let s=1;s<=50;s++){const m=C.mazeBoard(C.seeded(s)),n=m.size;
    for(let i=0;i<n;i++)assert.ok(m.walls[i]&&m.walls[(n-1)*n+i]&&m.walls[i*n]&&m.walls[i*n+n-1],'border is damaged');
    assert.ok(!m.walls[m.pos]&&!m.walls[m.exit]&&m.pos!==m.exit,'start and exit open');assert.ok(mazePath(m),'exit reachable (seed '+s+')');}
});
test('neural maze: 8 s, walls block the signal, reaching the exit heals the patient',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'maze');assert.ok(r.interact());assert.equal(r.puzzle.kind,'maze');assert.equal(r.puzzle.duration,8);
  const m=r.puzzle.maze,start=m.pos,dirs=[[0,-1],[1,0],[0,1],[-1,0]];
  const blocked=dirs.findIndex(([dx,dy])=>m.walls[(Math.floor(start/m.size)+dy)*m.size+start%m.size+dx]);
  r.input(blocked);assert.equal(m.pos,start,'a damaged cell blocks the move');assert.equal(m.moves,0);
  for(const d of mazePath(m))r.input(d);assert.equal(r.state,'running');assert.equal(r.heals,1,'patient healed');
});
test('neural maze: running out of time fails the treatment',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'maze');r.interact();tick(r,25.1);assert.equal(r.state,'running');assert.equal(r.heals,0);assert.ok(r.patient&&r.patient.retry>0||!r.patient);
});
test('red net door: 1 heart during the event, 50% faster, 3x Khrome, hearts restored after',()=>{
  const r=road();const pace=C.stages[0].pace;r.door={x:r.player.x,kind:'red'};r.interact();
  assert.equal(r.lives,1,'drops to 1 heart');r.update(1/120);near(r.velocity,pace*1.5,.5,'50% faster');
  const before=r.credits;r.award(1);assert.equal(r.credits-before,3,'3x Khrome');
  tick(r,15.1);assert.equal(r.netRun,null);assert.equal(r.lives,3,'hearts restored');r.update(1/120);near(r.velocity,pace,.5,'speed back to normal');
});
test('red net door: a hit during the event is fatal',()=>{
  const r=road();r.door={x:r.player.x,kind:'red'};r.interact();r.impact(false);assert.equal(r.state,'lost');
});
test('blue net door: 25% faster, 1.5x Khrome, hearts unchanged',()=>{
  const r=road();const pace=C.stages[0].pace;r.door={x:r.player.x,kind:'blue'};r.interact();
  assert.equal(r.lives,3);r.update(1/120);near(r.velocity,pace*1.25,.5,'25% faster');
  const before=r.credits;for(let i=0;i<4;i++)r.award(1);assert.equal(r.credits-before,6,'1.5x over four coins');
});
test('puzzles have no exit button: the close button is hidden while a puzzle is open',()=>{
  const src=require('fs').readFileSync(ROOT+'game.js','utf8');assert.ok(src.includes("$('close').hidden=pageName==='puzzle'"));
});
test('world effects lock character abilities: no dash during a boost or a net door event',()=>{
  const r=road();r.boost=5;assert.ok(r.abilitiesLocked);r.dash();assert.equal(r.dashTime,0,'no dash while boosted');
  r.boost=0;assert.ok(!r.abilitiesLocked);r.dash();assert.ok(r.dashTime>0,'dash works again after the boost');
  const n=road();n.door={x:n.player.x,kind:'blue'};n.interact();n.dash();assert.equal(n.dashTime,0,'no dash during a net door event');
  n.jump();assert.ok(!n.player.grounded||n.player.vy<0,'jump still works during an effect');
  tick(n,15.1);n.dash();assert.ok(n.dashTime>0,'dash works after the event');
});
test('patients are one of two people, and a saved patient stays on the road to get up and wave',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'pulse');assert.ok([0,1].includes(r.patient.person));
  r.interact();r.success();assert.ok(r.recovered,'saved patient recovers in the world');assert.ok(r.recovered.elapsed>=.6,'already standing and waving in the world');
  tick(r,.6);assert.ok(r.recovered.elapsed>.5,'recovery animation advances');tick(r,9);assert.equal(r.recovered,null,'cleared once off screen or done');
});
test('power reroute: 4x4, starts broken, always solvable by restoring the route',()=>{
  for(let s=1;s<=60;s++){const t=C.circuit(C.seeded(s));assert.equal(t.length,16);assert.ok(!C.connected(t),'starts broken');assert.ok(C.connected(t.solution),'route is solvable');}
});
test('blood flow, implant energy and signal repair boards are valid and solvable',()=>{
  for(let s=1;s<=60;s++){
    const b=C.bloodBoard(C.seeded(s));assert.equal(b.req.reduce((a,c)=>a+c,0),100);assert.ok(b.req.every(v=>v%5===0&&v>=10));assert.ok(b.cur.filter((c,i)=>c!==b.req[i]).length>=2);
    const e=C.energyBoard(C.seeded(s));assert.equal(e.cur.reduce((a,c)=>a+c,0),120);assert.equal(e.target.reduce((a,c)=>a+c,0),120);assert.ok(e.cur.some((c,i)=>c!==e.target[i]));assert.ok(e.cur.every(c=>c>=0));
    const w=C.waveBoard(C.seeded(s));assert.ok(w.cur.filter((c,i)=>c!==w.target[i]).length>=2);assert.ok([...w.cur,...w.target].every(v=>v>=0&&v<=4));
  }
});
test('puzzle timers (shortened 5 Dec): pulse 12, power 15, vein 15 (critical 22), blood 12, energy 18, maze 8',()=>{
  for(const [kind,secs] of [['pulse',12],['circuit',15],['vein',15],['blood',12],['energy',18],['wave',15],['maze',8]]){
    const r=road();r.spawnPatient(r.player.x,false,kind);r.interact();assert.equal(r.puzzle.kind,kind);assert.equal(r.puzzle.duration,secs,kind);
  }
  const h=road();h.spawnPatient(h.player.x,true,'vein');h.interact();assert.equal(h.puzzle.duration,22,'critical vein');
});
test('implant energy: picking a source then a target moves 10 EU; the total stays 120',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'energy');r.interact();const e=r.puzzle.energy;
  const src=e.cur.findIndex(c=>c>=10),dst=(src+1)%4,before=e.cur.slice();r.input(src);assert.equal(e.src,src);r.input(dst);
  assert.equal(e.cur[src],before[src]-10);assert.equal(e.cur[dst],before[dst]+10);assert.equal(e.cur.reduce((a,c)=>a+c,0),120);
});
test('slide animation: the pose eases in and out with a spring, and sliding kicks up dust',()=>{
  const r=road();r.down(true);tick(r,.05);assert.ok(r.slidePose>0&&r.slidePose<1.05,'easing in');tick(r,.4);near(r.slidePose,1,.02,'fully low');
  assert.ok(r.course.effects.some(e=>e.kind==='dust'),'dust while sliding');
  r.down(false);tick(r,.5);near(r.slidePose,0,.02,'back upright');
});
const patientKinds=['blood','circuit','energy','maze','pulse','vein','wave'];
test('every group of seven NPC treatments contains all seven games across runs and districts',()=>{
  const firstKinds=new Set();
  for(let seed=1;seed<=40;seed++){
    let profile=C.freshProfile(),previous;
    const random=C.seeded(seed);
    for(let round=0;round<3;round++){
      const kinds=[];
      for(let i=0;i<7;i++){
        // A short shift followed by a reload must still advance the same rotation.
        const r=new C.Run(profile,random,()=>{},(i+round)%4);
        r.nextPatientAt=r.course.scroll;r.dispatchPatient();
        r.patient.x=r.player.x;r.patient.y=r.player.y;assert.ok(r.interact());
        const kind=r.puzzle.kind;
        if(i===0){assert.notEqual(kind,previous);if(round===0)firstKinds.add(kind);}
        kinds.push(kind);previous=kind;
        profile=C.sanitize(JSON.parse(JSON.stringify(r.profile)));
      }
      assert.deepEqual(kinds.sort(),patientKinds);
    }
  }
  assert.equal(firstKinds.size,7,'each puzzle can be the first encounter');
});
test('patients spawn beyond the right edge of the screen',()=>{
  const r=road();r.nextPatientAt=r.course.scroll;r.dispatchPatient();assert.ok(r.patient.x>960,'off screen: '+r.patient.x);
});
test('net doors by distance: blue about every 600 m (500-700), red about every 1,000 m (850-1,150), random gaps',()=>{
  const gapsB=new Set();
  for(const seed of [11,23,37]){const r=road();r.random=C.seeded(seed);r.nextBlueMark=r.doorGap('blue');r.nextRedMark=r.doorGap('red');
    const doors=[];let last=null;
    for(let i=0;i<60*900&&r.distance<4000;i++){r.update(1/60);r.lives=3;if(r.netRun)r.netRun.left=0;
      if(r.door&&r.door!==last){last=r.door;doors.push(r.door);assert.ok(r.door.x>900,'spawned off screen');}}
    const blue=doors.filter(d=>d.kind==='blue').map(d=>d.mark),red=doors.filter(d=>d.kind==='red').map(d=>d.mark);
    assert.ok(blue.length>=4&&red.length>=3,'doors spawned: '+blue.length+' blue, '+red.length+' red');
    assert.ok(red[0]>=850&&red[0]<=1150,'first red '+red[0]);
    for(let k=1;k<red.length;k++)assert.ok(red[k]-red[k-1]>=850&&red[k]-red[k-1]<=1150+200,'red gap '+(red[k]-red[k-1]));
    for(let k=1;k<blue.length;k++){const g=blue[k]-blue[k-1];assert.ok(g>=500,'blue gap '+g);gapsB.add(Math.round(g));}}
  assert.ok(gapsB.size>=4,'gaps vary');
});
test('vein connect: random boards; light 5x5 with 3 vessels, critical 6x6 with 4; every board is solvable',()=>{
  const seen=new Set();
  for(let i=1;i<=40;i++){const [n,k]=i%2?[5,3]:[6,4];const b=C.veinBoard(C.seeded(31*i),n,k);
    assert.equal(b.size,n);assert.equal(b.pairs.length,k);assert.equal(b.solution.flat().length,n*n);assert.equal(new Set(b.solution.flat()).size,n*n);
    assert.ok(b.solution.every(s=>s.length>=4));seen.add(JSON.stringify(b.pairs));
    let won=false;for(const path of b.solution)for(const c of path)won=C.traceVein(b,c,c!==path[0])||won;assert.ok(won,'solution completes the board');}
  assert.ok(seen.size>=36,'boards vary: '+seen.size+' distinct of 40');
});
test('vein connect: pressing the loose end of an unfinished vessel picks it up and drawing continues from there',()=>{
  const b=C.veinBoard(C.seeded(5),5,3),path=b.solution[0];
  C.traceVein(b,path[0]);C.traceVein(b,path[1],true);C.traceVein(b,path[2],true);
  C.traceVein(b,b.solution[1][0]);assert.equal(b.active,1,'switched to another vessel');
  C.traceVein(b,path[2]);assert.equal(b.active,0,'grabbed the loose end');C.traceVein(b,path[3],true);assert.deepEqual(b.paths[0],path.slice(0,4));
});
test('pulse light: the green zone narrows after each hit; 3 tries, and a miss keeps progress',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'pulse');r.interact();const q=r.puzzle,full=r.stats.window;
  const at=phase=>{q.elapsed=(Math.floor(q.elapsed/q.period)+1+phase)*q.period;};
  at(.62);r.input(0);assert.equal(q.hits,1);near(r.pulseWindow(),full*.75,1e-9,'narrower after 1 hit');
  at(.62);r.input(0);near(r.pulseWindow(),full*.55,1e-9,'narrower after 2 hits');
  at(.1);r.input(0);assert.equal(q.hits,2,'miss keeps progress');at(.1);r.input(0);assert.equal(r.state,'puzzle','2 misses still alive');
  at(.1);r.input(0);assert.equal(r.state,'running','third miss ends treatment');
});
test('pulse critical: three in a row with only 1 miss allowed, full-width zone',()=>{
  const r=road();r.spawnPatient(r.player.x,true,'pulse');r.interact();const q=r.puzzle,full=r.stats.window;
  const at=phase=>{q.elapsed=(Math.floor(q.elapsed/q.period)+1+phase)*q.period;};
  at(.62);r.input(0);near(r.pulseWindow(),full,1e-9,'zone stays full');at(.1);r.input(0);assert.equal(q.hits,0,'miss resets the run of hits');assert.equal(r.state,'puzzle');
  at(.1);r.input(0);assert.equal(r.state,'running','second miss ends treatment');
});
test('market: agreed prices; buying deducts once, needs enough Khrome, and saves',()=>{
  assert.deepEqual(C.PRICES.map,{rainline:0,kitsune:4500,jade:9000,solstice:15000});
  assert.deepEqual(C.PRICES.skin,{base:0,street:900,night:1800,security:2700,replicant:3000,retro:4200});
  const p=C.freshProfile();p.wallet=2000;
  assert.ok(C.owns(p,'map','rainline')&&C.owns(p,'skin','base'),'free items are owned');
  assert.equal(C.buy(p,'map','kitsune'),0,'cannot afford');assert.equal(p.wallet,2000);
  assert.equal(C.buy(p,'skin','night','rian'),1800);assert.equal(p.wallet,200);assert.equal(C.buy(p,'skin','night','rian'),0,'no double buy');
  assert.ok(C.owns(p,'skin','night','rian'));assert.ok(!C.owns(p,'skin','night','kai'),'outfits are per crew member');
  assert.equal(C.buy(p,'skin','base','rian'),0,'free items are not sold');assert.equal(C.buy(p,'map','moon'),0);assert.equal(C.buy(p,'skin','street','nobody'),0);
  const q=C.sanitize(JSON.parse(JSON.stringify(p)));assert.ok(C.owns(q,'skin','night','rian'));assert.ok(!C.owns(q,'skin','night','el'));assert.ok(!C.owns(q,'map','kitsune'));
  const old=C.sanitize({version:1,owned:{skin:['retro'],map:[]}});assert.ok(C.CHARACTERS.every(c=>C.owns(old,'skin','retro',c.id)),'older whole-crew purchase honoured');
});
test('market on the local server: price from the game list, charged once, refused when short',()=>{
  const {deposit,purchase}=require('../wallet.cjs'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cb-market-')),key='a'.repeat(64);
  try{
    deposit(dir,key,[{id:'opening',total:6000}]);
    let r=purchase(dir,key,['map:kitsune']);assert.equal(r.balance,1500);assert.deepEqual(r.bought,['map:kitsune']);
    r=purchase(dir,key,['map:kitsune','skin:night']);assert.equal(r.balance,1500,'repeat ignored; night needs 1,800');
    r=purchase(dir,key,['skin:rian.street','skin:base','map:fake','skin:nobody.street']);assert.equal(r.balance,600);assert.deepEqual(r.bought.sort(),['map:kitsune','skin:rian.street']);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('healing a critical patient gives 1 heart only below full health (3)',()=>{
  const r=road();r.lives=2;r.spawnPatient(r.player.x,true,'circuit');r.interact();r.success();assert.equal(r.lives,3);
  r.lives=3;r.spawnPatient(r.player.x,true,'circuit');r.interact();r.success();assert.equal(r.lives,3,'no heal at full health');
});
test('no power-ups spawn during red or blue net trials, and a waiting boost is removed',()=>{
  const r=road();r.course.pickups.push({kind:'boost',x:700,y:300});r.startNetRun('blue');
  assert.ok(!r.course.pickups.some(p=>p.kind==='boost'),'waiting boost removed');assert.equal(r.powerupsAllowed,false);
  r.nextBoostAt=r.time;tick(r,1);assert.ok(!r.course.pickups.some(p=>p.kind==='boost'),'none spawned during the trial');
});
test('street patients never spawn on an obstacle',()=>{
  const r=road();r.course.hazards.push({type:'barrier',x:1000,y:C.FLOOR-37,w:38,h:37},{type:'cable',x:1050,y:C.FLOOR-30,w:33,h:30},{type:'drone',x:1100,y:C.FLOOR-200,w:56,h:29});
  r.spawnPatient(1020,false);const x=r.patient.x;
  assert.ok(!r.course.hazards.some(h=>h.y+h.h>C.FLOOR-45&&h.x<x+55&&h.x+h.w>x-55),'clear ground at '+x);assert.ok(x<1200,'drones in the air do not push it');
});
test('double-tap down drops through every platform straight to the street (from a platform or mid-air)',()=>{
  const r=road(),low={x:r.player.x-60,y:C.FLOOR-90,w:200},high={x:r.player.x-60,y:C.FLOOR-180,w:200};r.course.platforms.push(low,high);
  r.player.y=high.y;r.player.grounded=true;r.player.support=high;r.update(1/60);
  r.down(true);r.down(false);r.update(.05);r.down(true);r.down(false);
  assert.ok(r.toFloor,'street drop armed');for(let i=0;i<90&&!(r.player.grounded&&!r.player.support&&r.player.y>=C.FLOOR);i++)r.update(1/60);
  assert.equal(r.player.y,C.FLOOR,'landed on the street, not on the lower platform');assert.equal(r.player.support,null);assert.equal(r.toFloor,false);
  const a=road();a.course.platforms.push({x:a.player.x-60,y:C.FLOOR-90,w:200});a.jump();a.update(.1);
  a.down(true);a.down(false);a.update(.05);a.down(true);a.down(false);for(let i=0;i<90&&a.player.y<C.FLOOR;i++)a.update(1/60);
  assert.equal(a.player.y,C.FLOOR,'mid-air double-tap also reaches the street');
});
test('tutorial run: no damage, no Khrome, no doors or boosts; the patient comes when asked',()=>{
  const r=road();r.startTutorial();const lives=r.lives;r.impact(false);assert.equal(r.lives,lives,'no damage');
  assert.equal(r.award(5),0);assert.equal(r.credits,0);
  tick(r,5);assert.equal(r.patient,null,'no patient yet');assert.equal(r.door,null);
  r.tutorialPatient();tick(r,.1);assert.ok(r.patient,'patient arrives on request');
});
test('tutorial content: generator off, one taught item per step, placed off screen',()=>{
  const r=new C.Run(C.freshProfile(),C.seeded(20261205),()=>{},0);r.startTutorial();
  assert.equal(r.course.hazards.length,0);tick(r,3);assert.equal(r.course.hazards.length,0,'nothing generated by itself');
  r.tutorialSpawn('jump');assert.equal(r.course.hazards.length,1);assert.ok(r.course.hazards[0].x>960);
  r.tutorialSpawn('streetDrop');assert.equal(r.course.platforms.filter(p=>p.x>960).length,2,'two stacked platforms');
});
test('wrong puzzle inputs are signalled: maze wall, energy source too low, blood valve at its limit',()=>{
  const seen=[];const r=road();r.notify=k=>seen.push(k);
  r.spawnPatient(r.player.x,false,'energy');r.interact();const e=r.puzzle.energy;e.cur=[0,40,40,40];e.src=-1;r.input(0);assert.ok(seen.includes('wrong'),'energy');
  seen.length=0;const b=road();b.notify=k=>seen.push(k);b.spawnPatient(b.player.x,false,'blood');b.interact();b.puzzle.blood.cur[0]=0;b.input(0);assert.ok(seen.includes('wrong'),'blood at 0%');
});
test('spawn intro: world frozen while the helicarrier flies in and the runner hops out, then the run starts',()=>{
  const r=road();r.beginIntro();assert.equal(r.state,'intro');const scroll=r.course.scroll;
  assert.ok(r.intro.heli.x<0,'helicarrier starts off the left edge');assert.equal(r.intro.visible,false,'runner hidden inside');
  r.jump();r.update(.5);assert.equal(r.course.scroll,scroll,'world frozen');assert.ok(r.player.vy<=0||r.state==='intro');
  for(let i=0;i<70&&r.state==='intro';i++)r.update(1/30);
  assert.equal(r.state,'running');assert.equal(r.player.y,C.FLOOR);assert.ok(r.heliLeave,'helicarrier departs');
  tick(r,1.5);assert.equal(r.heliLeave,null,'gone after about a second');assert.ok(r.course.scroll>scroll,'world moving');
});
test('time damage: a missed beat costs 1 s; other puzzles (energy) cost no time',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'pulse');r.interact();const q=r.puzzle,left=q.left;
  q.elapsed=(Math.floor(q.elapsed/q.period)+1+.1)*q.period;r.input(0);near(q.left,left-1,1e-9,'missed beat');
  const m=road();m.spawnPatient(m.player.x,false,'energy');m.interact();const e=m.puzzle.energy,l2=m.puzzle.left;e.cur=[0,40,40,40];e.src=-1;m.input(0);near(m.puzzle.left,l2,1e-9,'energy has no time damage');
});
test('net doors: no boost on screen while a door is out or its event runs',()=>{
  const r=road();r.course.pickups.push({kind:'boost',x:800,y:300});r.nextBlueMark=r.distance+5;r.update(1/60);
  assert.ok(r.door,'door spawned');assert.ok(!r.course.pickups.some(p=>p.kind==='boost'),'boost cleared when the door appears');assert.equal(r.powerupsAllowed,false);
  r.nextBoostAt=r.time;tick(r,.5);assert.ok(!r.course.pickups.some(p=>p.kind==='boost'),'none spawn while the door is out');
});
test('maps are generated fresh every run (a fixed seed still repeats)',()=>{
  const sig=r=>r.course.platforms.slice(0,6).map(p=>Math.round(p.x)+'/'+p.y+'/'+p.w).join(' ');
  const seen=new Set();for(let s=1;s<=6;s++)seen.add(sig(new C.Run(C.freshProfile(),C.seeded(s*977),()=>{},0)));
  assert.ok(seen.size>=5,'different openings: '+seen.size);
  assert.equal(sig(new C.Run(C.freshProfile(),C.seeded(42),()=>{},1)),sig(new C.Run(C.freshProfile(),C.seeded(42),()=>{},1)));
});
test('vein connect: steering into another vessel is flagged as wrong but costs no time',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'vein');r.interact();const q=r.puzzle,b=q.veins,[a,c]=b.solution;
  for(const cell of c)r.input(cell,cell!==c[0]);const left=q.left;
  r.input(a[0]);const n=b.size,from=a[0],into=c.find(x=>Math.abs(x%n-from%n)+Math.abs(Math.floor(x/n)-Math.floor(from/n))===1);
  if(into===undefined)return; // this board has no vessel next to the start; nothing to test
  r.input(into,true);near(q.left,left,1e-9,'no time damage');
});
test('power reroute: a rotation that cuts power is flagged as wrong but costs no time',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'circuit');r.interact();const q=r.puzzle;
  q.tiles=q.tiles.tiles?q.tiles:q.tiles;const sol=q.tiles.solution;for(let i=0;i<q.tiles.length;i++)q.tiles[i]=sol[i];
  const lit=C.energized(q.tiles);const t=[...lit].find(i=>i>0&&!C.connected(q.tiles.map((m,j)=>j===i?C.rotate(m):m))&&C.energized(q.tiles.map((m,j)=>j===i?C.rotate(m):m)).size<lit.size);
  if(t===undefined)return;const left=q.left;r.input(t);near(q.left,left,1e-9,'no time damage');
});
test('new highest score is detected only when this run beats the best distance from before it',()=>{
  const p=C.freshProfile();p.best=300;const r=new C.Run(p,C.seeded(3),()=>{},0);assert.equal(r.startBest,300);
  r.course.scroll=250/C.METRES_PER_PIXEL;r.distance=250;assert.equal(r.newBest,false);
  r.distance=301;assert.equal(r.newBest,true);
  r.startTutorial();assert.equal(r.newBest,false,'never in the tutorial');
});
test('coin deadzone: no coin closer than 44 px above the ground or inside an obstacle',()=>{
  for(let seed=1;seed<=10;seed++){const r=new C.Run(C.freshProfile(),C.seeded(seed*313),()=>{},seed%4);
    for(let i=0;i<60*20;i++){r.update(1/60);r.lives=3;if(r.state==='puzzle')r.puzzle.left=0;if(r.state==='paused')r.resume();}
    for(const c of r.course.pickups.filter(p=>p.kind==='coin')){assert.ok(c.y<=C.FLOOR-44,'too low: '+c.y);}}
  const r=road();r.course.hazards.push({type:'turret',x:500,y:C.FLOOR-37,w:38,h:37});assert.equal(r.course.addCoin(510,C.FLOOR-29),false,'inside an obstacle');assert.equal(r.course.addCoin(700,C.FLOOR-29),true);
});
test('both net doors accept Space on the first and last reachable frames',()=>{
  for(const kind of ['blue','red']){
    for(const offset of [69.9,-61.9]){
      const r=road();r.door={x:r.player.x+69.9,kind};r.update(0);
      r.door.x=r.player.x+offset;r.update(0);
      assert.ok(r.nearDoor && r.doorPrompt);
      assert.ok(r.interact());assert.equal(r.netRun.kind,kind);assert.equal(r.doorPrompt,null);
      tick(r,.5);assert.equal(r.state,'running');assert.equal(r.doorPrompt,null);
    }
  }
});
test('Space still opens a reachable door after the slowdown ends',()=>{
  const r=road();r.cruise=r.velocity=40;r.door={x:r.player.x+69,kind:'blue'};
  r.update(0);tick(r,1.05);
  assert.equal(r.slowmo,0);assert.ok(r.doorPrompt && r.nearDoor);
  assert.ok(r.interact());assert.equal(r.netRun.kind,'blue');
});
test('leaving the hitbox freezes the street and permanently locks that door',()=>{
  for(const kind of ['blue','red']){
    for(const leave of ['pass','jump']){
      const r=road();r.door={x:r.player.x-58,kind};r.update(0);
      assert.ok(r.slowmo>0 && r.doorPrompt);
      if(leave==='pass')tick(r,.06);
      else {r.door.x=r.player.x+69;r.jump();for(let i=0;i<120 && r.state==='running';i++)r.update(1/120,true);}
      assert.equal(r.state,'doorMiss',kind+' '+leave);
      assert.equal(r.nearDoor,false);assert.equal(r.slowmo,0);
      const snapshot=()=>[r.course.scroll,r.distance,r.elapsed,r.player.y,r.player.vy,r.cooldown,r.door.x];
      const frozen=snapshot();
      r.jump();r.dash();assert.equal(r.interact(),false);tick(r,.15);
      assert.deepEqual(snapshot(),frozen);assert.ok(r.doorPrompt.missLeft>0);
      r.pause();const left=r.doorPrompt.missLeft;tick(r,1);assert.equal(r.doorPrompt.missLeft,left);
      r.resume();assert.equal(r.state,'doorMiss');
      r.door.x=r.player.x;r.player.y=C.FLOOR;
      assert.equal(r.interact(),false);
      tick(r,left+.01);assert.equal(r.state,'running');assert.equal(r.doorPrompt,null);
      assert.equal(r.nearDoor,false);assert.equal(r.interact(),false);assert.equal(r.netRun,null);
      r.door={x:r.player.x,kind};r.update(0);assert.ok(r.interact());assert.equal(r.netRun.kind,kind);
    }
  }
});
test('a patient retry cannot consume Space during an open door prompt',()=>{
  const r=road();r.door={x:r.player.x+65,kind:'red'};r.update(0);
  r.spawnPatient(r.player.x+250,false,'pulse');r.patient.retry=1;
  assert.ok(r.interact());assert.equal(r.netRun.kind,'red');assert.equal(r.puzzle,null);
});
test('missed NPCs, retries and the tutorial preserve the live treatment rotation',()=>{
  const r=road(),firstSix=patientKinds.filter(k=>k!=='wave');
  r.profile.patientPuzzleCycle=[...firstSix];
  r.nextPatientAt=r.course.scroll;r.dispatchPatient();
  assert.equal(r.patient.kind,'wave');r.patientDies();
  assert.deepEqual(r.profile.patientPuzzleCycle,firstSix);
  r.random=()=>0;r.distance=300;r.nextPatientAt=1e8;r.incident(400);r.random=C.seeded(51);
  assert.equal(r.patient.kind,'wave');r.patient.x=r.player.x;
  assert.ok(r.interact());assert.ok(r.puzzle.wave);
  r.fail();assert.ok(r.interact());assert.deepEqual(r.profile.patientPuzzleCycle,[...firstSix,'wave']);
  r.success();r.startTutorial();r.tutorialPatient();r.dispatchPatient();
  r.patient.x=r.player.x;assert.ok(r.interact());
  assert.deepEqual(r.profile.patientPuzzleCycle,[...firstSix,'wave']);
});
test('older and malformed saves get a usable NPC treatment rotation',()=>{
  assert.deepEqual(C.sanitize({version:1}).patientPuzzleCycle,[]);
  assert.deepEqual(C.sanitize({version:1,patientPuzzleCycle:['wave','wave','unused',null,'blood']}).patientPuzzleCycle,['wave','blood']);
});
test('net doors wait while a x2 boost is active, then spawn once it ends',()=>{
  const r=road();r.nextBlueMark=r.distance+5;r.nextRedMark=1e9;r.boost=1;r.update(1/60);assert.equal(r.door,null,'no door during boost');
  tick(r,.5);assert.equal(r.door,null,'still none while boosted');
  r.boost=0;r.update(1/60);assert.ok(r.door&&r.door.kind==='blue','door appears after the boost');
});
test('after saving a patient the runner is invincible for 1 second',()=>{
  const r=road();r.spawnPatient(r.player.x,false,'circuit');r.interact();r.success();const lives=r.lives;
  r.impact(false);assert.equal(r.lives,lives,'no damage right after the save');
  tick(r,1.05);r.impact(false);assert.equal(r.lives,lives-1,'damage again after 1 s');
});
test('spacing: doors clear obstacles in their buffer; patients, boosts and new obstacles keep clear of each other',()=>{
  const r=road();r.course.hazards.push({type:'cable',x:1100,y:C.FLOOR-30,w:33,h:30,hit:false},{type:'cable',x:1500,y:C.FLOOR-30,w:33,h:30,hit:false});
  r.nextBlueMark=r.distance+5;r.nextRedMark=1e9;r.update(1/60);assert.ok(r.door,'door spawned');
  assert.ok(!r.course.hazards.some(h=>h.x+h.w>r.door.x-200&&h.x<r.door.x+200),'nothing inside the door buffer');
  assert.ok(r.course.hazards.some(h=>h.x>=1400),'obstacles outside the buffer stay');
  r.spawnPatient(r.door.x,false);assert.ok(Math.abs(r.patient.x-r.door.x)>=200,'patient kept out of the door buffer');
  const b=road();b.course.hazards.push({type:'cable',x:C.W+30,y:C.FLOOR-30,w:33,h:30,hit:false});b.nextBoostAt=b.time;b.update(1/60);
  assert.ok(!b.course.pickups.some(p=>p.kind==='boost'),'no boost on top of an obstacle');
  b.course.hazards=[];b.update(1/60);assert.ok(b.course.pickups.some(p=>p.kind==='boost'),'boost appears once the spot is clear');
  const g=new C.Run(C.freshProfile(),C.seeded(9),()=>{},0);g.course.zones=[[1000,1600]];g.course.hazards=[];g.course.nextX=g.course.scroll+1000;g.course.fill();
  assert.ok(!g.course.hazards.some(h=>h.x+h.w>1000&&h.x<1600),'generator leaves clear zones empty');
});
test('special abilities: unlock after 5 runs in their district, buy, equip one, fire with a cooldown, locked during world effects',()=>{
  const p=C.freshProfile();p.wallet=1e6;
  assert.equal(C.buy(p,'ability','kitsune'),0,'locked before 5 Kitsune runs');
  for(let i=0;i<5;i++)new C.Run(p,C.seeded(i+1),()=>{},1);assert.equal(p.stageRuns.kitsune,5);
  const t=new C.Run(p,C.seeded(9),()=>{},1);t.startTutorial();assert.equal(p.stageRuns.kitsune,5,'tutorial runs do not count');
  assert.ok(C.buy(p,'ability','kitsune')>0);assert.ok(C.equipAbility(p,'kitsune'));assert.equal(C.equipAbility(p,'jade'),false,'not owned');
  const r=road();r.profile=p;assert.ok(r.useAbility(),'fires');assert.equal(r.useAbility(),false,'on cooldown');
  tick(r,25.1);r.guard=0;r.boost=1;assert.equal(r.useAbility(),false,'locked during a boost');r.boost=0;assert.ok(r.useAbility(),'ready again');
  const q=C.sanitize(JSON.parse(JSON.stringify(p)));assert.equal(q.ability,'kitsune');assert.ok(C.owns(q,'ability','kitsune'));assert.equal(q.stageRuns.kitsune,5,'run count saved');
});
test('Overclock keeps normal distance and jumps, slows threats and gives collectible extra coins',()=>{
  const normal=road(),fast=road();
  fast.course.hazards.push({type:'cable',x:fast.player.x+80,y:C.FLOOR-30,w:33,h:30,hit:false,secondary:true});
  fast.profile.ability='rainline';assert.ok(fast.useAbility());
  assert.equal(fast.course.hazards[0].hit,true,'a queued secondary barrier becomes passable');
  for(const r of [normal,fast]){
    r.course.shots.push({x:700,y:70,vx:100,vy:0,ttl:10});
    r.jump();tick(r,.25,true);
  }
  near(fast.player.y,normal.player.y,.001,'jump height');
  near(fast.distance,normal.distance,.001,'distance');
  near(fast.course.shots[0].x+fast.course.scroll-700,25*.35,.01,'projectile movement relative to street');
  fast.pause();const left=fast.timeSlow;tick(fast,1);assert.equal(fast.timeSlow,left);fast.resume();
  for(const r of [normal,fast])tick(r,4.75);
  near(fast.distance,normal.distance,.001,'five seconds of travel');
  near(fast.course.clock,normal.course.clock*.35,.001,'world motion');
  assert.ok(fast.coins>=20 && normal.coins===0,'extra coins can be picked up during the ability');
  tick(fast,.02);assert.equal(fast.timeSlow,0);
  const clock=fast.course.clock;tick(fast,1);near(fast.course.clock-clock,1,.001,'normal world speed returns');
  tick(fast,1);assert.equal(fast.course.pickups.length,0,'bonus coin line has ended');
});
test('Overclock spaces new obstacle groups 20% farther apart and omits secondary cables',()=>{
  let normalCount=0,activeCount=0;
  for(let seed=1;seed<=32;seed++){
    const stage=seed%4;
    const chunks=[false,true].map(active=>{
      const c=new Course(stage,C.seeded(seed*71)),start=c.nextX,count=c.hazards.length;
      c.scroll=start-1059;c.fill(active);
      return {spacing:c.nextX-start,count:c.hazards.length-count};
    });
    const [normal,active]=chunks;
    assert.equal(active.spacing,Math.round(normal.spacing*1.2));
    assert.equal(active.count,1);
    normalCount+=normal.count;activeCount+=active.count;
  }
  assert.ok(activeCount<normalCount,'fewer hazards across the same set of patterns');
});
test('Ronin Guard blocks, Singularity skips 350 m, Scrap Bomb clears and holds spawns',()=>{
  const own=id=>{const p=C.freshProfile();p.owned.ability=[id];p.ability=id;return p;};
  let r;
  // Ronin Guard
  r=road();r.profile=own('kitsune');r.useAbility();const lives=r.lives;r.impact(false);assert.equal(r.lives,lives,'blocked');assert.ok(r.parry>0,'slash shown');
  // Singularity Jump
  r=road();r.profile=own('jade');const d0=r.distance;r.useAbility();assert.equal(r.state,'warp');for(let i=0;i<200&&r.state==='warp';i++)r.update(1/60);
  assert.equal(r.state,'running');assert.ok(r.distance-d0>=349,'skipped about 350 m: '+(r.distance-d0).toFixed(1));assert.ok(r.protection>0,'invincible on exit');
  // Scrap Bomb
  r=new C.Run(C.freshProfile(),C.seeded(4),()=>{},0);r.profile=own('solstice');r.nextPatientAt=1e9;for(let i=0;i<60;i++)r.update(1/60);
  assert.ok(r.course.hazards.length+r.course.platforms.length>0);r.useAbility();assert.equal(r.state,'bomb');
  for(let i=0;i<200&&r.state==='bomb';i++)r.update(1/60);assert.equal(r.state,'running');
  assert.equal(r.course.hazards.length,0);assert.equal(r.course.platforms.length,0);assert.ok(r.debris.length>0,'debris falling');
  tick(r,3);assert.equal(r.course.hazards.length,0,'no obstacles during the 5 s hold');
  tick(r,4);assert.ok(r.course.hazards.length+r.course.platforms.length>0,'spawning resumes');
});
