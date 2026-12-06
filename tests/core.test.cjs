const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');
function memory() { const map = new Map(); return { getItem: k => map.get(k) || null, setItem: (k,v) => map.set(k,v) }; }
function tick(r, seconds, thrust = false) { for (let i = 0; i < Math.ceil(seconds * 120); i++) r.update(1/120, thrust); }

test('all four avatars have identical stats at every upgrade level', () => {
  const p = C.freshProfile();
  for (let level = 0; level <= 3; level++) {
    for (const u of C.UPGRADES) p.upgrades[u.id] = level;
    const expected = C.stats(p);
    for (const c of C.CHARACTERS) { C.selectCharacter(p, c.id); assert.deepEqual(C.stats(p), expected); assert.deepEqual(new C.Run(p).stats, expected); }
  }
});
test('the default outfit is free; bought outfits fit all 24 crew and outfit combinations without changing stats', () => {
  const p = C.freshProfile();
  C.setLevel(p, 'shield', 2);
  const expected = C.stats(p);
  assert.ok(C.equipSkin(p, 'base'));assert.equal(C.equipSkin(p, 'night'), false, 'locked until bought');
  p.wallet = 12600 * 4;
  for (const c of C.CHARACTERS) for (const s of C.SKINS) if (C.PRICES.skin[s.id]) assert.equal(C.buy(p, 'skin', s.id, c.id), C.PRICES.skin[s.id]);
  for (const c of C.CHARACTERS) {
    assert.ok(C.selectCharacter(p, c.id));
    for (const s of C.SKINS) {
      assert.ok(C.equipSkin(p, s.id));
      assert.equal(p.equipped[c.id], s.id);
      assert.deepEqual(C.stats(p), expected);
    }
  }
  assert.equal(p.wallet, 0, 'all five paid outfits cost 12,600 per crew member');
  assert.equal(C.selectCharacter(p, 'unknown'), false);
  assert.equal(C.equipSkin(p, 'unknown'), false);
});
test('gear levels can be freely raised and lowered, with bounds enforced', () => {
  const p = C.freshProfile();
  for (const gear of C.UPGRADES) {
    for (const level of [3, 0, 2, 1]) {
      assert.ok(C.setLevel(p, gear.id, level));
      assert.equal(p.upgrades[gear.id], level);
    }
    for (const invalid of [NaN, -1, 4, 2.5]) assert.equal(C.setLevel(p, gear.id, invalid), false);
  }
  assert.equal(C.setLevel(p, 'fake', 1), false);
  assert.equal(p.wallet, 0);
});
test('save round trip retains each wearer’s outfit, balance, gear and selected stage', () => {
  const store = memory(), p = C.freshProfile();
  p.wallet=19800;C.buy(p,'map','solstice');C.buy(p,'skin','night','rian');C.buy(p,'skin','replicant','kai');p.stage=3;
  C.equipSkin(p,'night');C.selectCharacter(p,'kai');C.equipSkin(p,'replicant');C.setLevel(p,'magnet',2);
  assert.ok(C.save(store,p));assert.deepEqual(C.load(store).profile,p);
});
test('audio preferences migrate old saves and preserve silent channels', () => {
  const defaults = C.freshProfile();
  assert.equal(defaults.muted, false);
  const old = C.sanitize({version:1, muted:true});
  assert.equal(old.muted, true);
  assert.deepEqual([defaults.musicVolume, defaults.effectsVolume], [.60, .15]);
  assert.deepEqual([old.musicVolume, old.effectsVolume], [.60, .15]);
  const store = memory();
  C.save(store, {...old, muted:false, musicVolume:0, effectsVolume:.37});
  const saved = C.load(store).profile;
  assert.deepEqual([saved.muted,saved.musicVolume,saved.effectsVolume], [false,0,.37]);
  assert.equal(C.sanitize({version:1, effectsVolume:12}).effectsVolume,1);
  assert.equal(C.sanitize({version:1, musicVolume:'bad'}).musicVolume,defaults.musicVolume);
});
test('malformed saves and unavailable storage recover without crashing', () => {
  const store = memory(); store.setItem(C.KEY, '{oops'); assert.ok(C.load(store).warning);
  const bad = { getItem() { throw Error(); }, setItem() { throw Error(); } };
  assert.deepEqual(C.load(bad).profile, C.freshProfile()); assert.equal(C.save(bad, C.freshProfile()), false);
});
test('old saves are bounded: locked outfits and districts fall back to the free ones', () => {
  const p = C.sanitize({version:1, wallet:-4, selected:'mako', characters:['rian'], skins:['base'], equipped:{kai:'night',el:'fake'}, upgrades:{shield:999, magnet:'6'}, unlocked:1});
  assert.equal(p.selected,'mako');assert.equal(p.equipped.kai,undefined,'night not owned');assert.equal(p.equipped.el,undefined);
  assert.equal(p.wallet,0);assert.equal(p.upgrades.shield,3);assert.equal(p.upgrades.magnet,0);assert.equal(p.stage,0,'district 2 not owned');
  for(let i=0;i<C.stages.length;i++)assert.equal(new C.Run(p,Math.random,()=>{},i).stageIndex,i);
});
function clearRoad(r) {
  r.course.platforms=[];r.course.hazards=[];r.course.pickups=[];r.course.nextX=1e8;r.nextPatientAt=1e8;
}
function road(stage=0){const r=new C.Run(C.freshProfile(),C.seeded(741),()=>{},stage);clearRoad(r);r.ramp=false;r.cruise=r.velocity=C.stages[stage].pace;return r;}
function veinSolution(board){if(!board.solution)assert.fail('Missing vessel route');return board.solution;}
function mazePath(m){const n=m.size,dirs=[[0,-1],[1,0],[0,1],[-1,0]],prev=new Map([[m.pos,null]]),q=[m.pos];
  while(q.length){const c=q.shift();if(c===m.exit)break;dirs.forEach(([dx,dy],d)=>{const x=c%n+dx,y=Math.floor(c/n)+dy,i=y*n+x;if(x>=0&&y>=0&&x<n&&y<n&&!m.walls[i]&&!prev.has(i)){prev.set(i,[c,d]);q.push(i);}});}
  if(!prev.has(m.exit))return null;const out=[];for(let c=m.exit;prev.get(c);c=prev.get(c)[0])out.unshift(prev.get(c)[1]);return out;}
function playTriage(r){
  const q=r.puzzle;
  if(q.kind==='pulse'){
    if(Math.abs(r.pulsePhase()-.62)<.04)r.input(0);
  } else if(q.kind==='circuit'){
    for(let i=0;i<q.tiles.length&&r.state==='puzzle';i++){let k=0;while(r.state==='puzzle'&&q.tiles[i]!==q.tiles.solution[i]&&k++<4)r.input(i);}
    if(r.state==='puzzle')assert.fail('Unsolvable circuit');
  } else if(q.kind==='vein'){
    for(const path of veinSolution(q.veins))for(const cell of path)r.input(cell);
  } else if(q.kind==='blood'){const b=q.blood;for(let v=0;v<3&&r.state==='puzzle';v++)while(r.state==='puzzle'&&b.cur[v]!==b.req[v])r.input(v*2+(b.cur[v]<b.req[v]?1:0));
  } else if(q.kind==='energy'){const e=q.energy;let guard=0;while(r.state==='puzzle'&&guard++<40){r.input(e.cur.findIndex((c,i)=>c>e.target[i]));r.input(e.cur.findIndex((c,i)=>c<e.target[i]));}
  } else if(q.kind==='wave'){const w=q.wave;for(let s=0;s<3&&r.state==='puzzle';s++)while(r.state==='puzzle'&&w.cur[s]!==w.target[s])r.input(s*2+(w.cur[s]<w.target[s]?1:0));
  } else if(q.kind==='maze'){const p=mazePath(q.maze);if(p&&p.length)r.input(p[0]);
  } else if(q.elapsed>=q.sequence.length*.72+.3)r.input(q.sequence[q.hits]);
}
test('pace is constant at the district speed and ignores move input',()=>{
  const r=road();tick(r,.6);assert.ok(r.distance>10);assert.equal(r.velocity,260);
  r.move(-1);tick(r,1);assert.equal(r.velocity,260);r.move(1,true);tick(r,1);assert.equal(r.velocity,260);
});
test('dash has a 2 second cooldown',()=>{
  const r=road();r.dash();assert.equal(r.cooldown,2);tick(r,1);r.dash();assert.ok(r.cooldown>0&&r.cooldown<2);tick(r,1.1);assert.equal(r.cooldown,0);
});
test('ground pound: down in the air falls fast, then lands and resets',()=>{
  const r=road();r.course.platforms=[];r.jump();tick(r,.15,true);r.drop();assert.ok(r.pounding);assert.ok(r.player.vy>=900);
  tick(r,.6);assert.ok(r.player.grounded);assert.equal(r.pounding,false);
});
test('short and long jumps, one air jump, and rooftop drop',()=>{
  const high=road(),low=road();high.jump();low.jump();tick(high,.38,true);tick(low,.38);assert.ok(high.player.y<low.player.y-28);
  high.jump();assert.equal(high.airJump,false);tick(high,.1,true);const speed=high.player.vy;high.jump();assert.equal(high.player.vy,speed);
  tick(high,2);assert.ok(high.airJump && high.player.grounded);
  high.course.platforms=[{x:100,y:C.FLOOR-70,w:600}];high.jump();tick(high,1,true);
  assert.ok(high.player.support);high.drop();tick(high,.65);assert.equal(high.player.y,C.FLOOR);
});
test('coins bank once and persist on an unfinished run; boost instantaneously doubles speed and survives impacts',()=>{
  const r=road();const p=r.profile;r.course.pickups=[{kind:'coin',x:184,y:C.FLOOR-24},{kind:'boost',x:184,y:C.FLOOR-24}];
  tick(r,.1);assert.equal(r.coins,1);assert.equal(p.wallet,1);assert.equal(r.velocity,520);r.impact(true);assert.equal(r.lives,3);assert.ok(r.boost>4);
  r.pause();const remaining=r.boost;tick(r,2);assert.equal(r.boost,remaining);r.resume();tick(r,5);assert.equal(r.velocity,260);assert.ok(p.wallet>1,'boost spawns extra Khrome');
  const store=memory();C.save(store,p);assert.equal(C.load(store).profile.wallet,p.wallet);
});
test('a boost blocks new patients and the run has no finish line',()=>{
  const r=road();assert.equal(r.finish,Infinity);r.patient=null;r.nextPatientAt=r.course.scroll;
  r.boost=5;r.dispatchPatient();assert.equal(r.patient,null,'no patient while boosted');
  r.boost=0;r.dispatchPatient();assert.ok(r.patient,'patients resume after the boost');
});
test('automatic contact starts one puzzle, freezes the road and the patient countdown (treatment time is the only timer), then resumes the run',()=>{
  const r=road();r.spawnPatient(400,false);tick(r,.85);assert.equal(r.state,'puzzle');const distance=r.distance,t=r.patient.time;
  const left=r.puzzle.left;r.update(.5);assert.equal(r.distance,distance);assert.equal(r.patient.time,t,'patient countdown paused');assert.ok(Math.abs(r.puzzle.left-(left-.5))<1e-9,'treatment time runs');r.pause();r.update(12);assert.equal(r.patient.time,t);
  r.resume();for(let i=0;i<400&&r.state==='puzzle';i++){playTriage(r);r.update(1/60);}
  assert.equal(r.state,'running');assert.equal(r.heals,1);assert.equal(r.credits,5);tick(r,.5);assert.ok(r.distance>distance);
});
test('a missed patient dies at the left edge with a skull and costs exactly one life; scrolling never halts',()=>{
  const r=road();const platform={x:205,y:C.FLOOR-140,w:140};r.course.platforms.push(platform);r.spawnPatient(250,true,'circuit',platform);
  const at=r.distance;tick(r,2);assert.equal(r.state,'running');assert.equal(r.patient,null);assert.equal(r.lives,2);assert.ok(r.deadPatient,'skull shown');assert.ok(r.distance>at);
  r.spawnPatient(r.player.x+400,false);r.update(.01);r.patient.time=.01;r.update(.03);assert.equal(r.state,'running');assert.equal(r.puzzle,null);assert.equal(r.lives,1,'a light timeout costs a life too');
});
test('failed triage shortens time by 30%, allows a retry and never reopens automatically',()=>{
  const r=road();r.spawnPatient(190,true);r.update(.02);const before=r.patient.time;
  r.fail();assert.equal(r.patient.time,before*.7);tick(r,.15);assert.equal(r.state,'running');assert.ok(r.interact());
  r.fail();tick(r,2);assert.equal(r.interact(),false);
});
test('vein boards disallow crossovers, support backtracking and require full coverage across variants',()=>{
  for(let i=0;i<24;i++){
    const board=C.veinBoard(C.seeded(173*i));const paths=veinSolution(board);const p=paths[0];
    C.traceVein(board,p[0]);C.traceVein(board,p[1]);C.traceVein(board,p[2]);C.traceVein(board,p[1]);assert.deepEqual(board.paths[0],p.slice(0,2));
    for(const cell of p.slice(2))assert.equal(C.traceVein(board,cell),false);
    C.traceVein(board,paths[1][0]);C.traceVein(board,p[2]);assert.deepEqual(board.paths[0],p);
    for(const cell of paths[1].slice(1))assert.equal(C.traceVein(board,cell),false);
    for(const cell of paths[2].slice(0,-1))assert.equal(C.traceVein(board,cell),false);assert.ok(C.traceVein(board,paths[2].at(-1)));
  }
});
test('net doors are optional, open no puzzle, and run a 15 s event',()=>{
  const r=road();r.door={x:r.player.x,kind:'blue'};assert.ok(r.interact());assert.equal(r.state,'running');assert.equal(r.puzzle,null);assert.equal(r.door,null);
  assert.equal(r.netRun.left,15);tick(r,15.1);assert.equal(r.netRun,null,'event ends after 15 s');
});
test('receipts are additive per player and repeated or delayed deposits cannot duplicate coins',()=>{
  const {deposit}=require('../wallet.cjs'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'khrome-check-'));
  try{
    const a='a'.repeat(64),b='b'.repeat(64),id=require('node:crypto').randomUUID();
    assert.equal(deposit(dir,a,[{id:'opening',total:57}]),57);
    assert.equal(deposit(dir,a,[{id,total:3}]),60);assert.equal(deposit(dir,a,[{id,total:9}]),66);
    assert.equal(deposit(dir,a,[{id,total:3},{id:'opening',total:57}]),66);
    assert.equal(deposit(dir,b,[]),0);assert.equal(deposit(dir,b,[{id,total:1}]),1);assert.equal(deposit(dir,a,[]),66);
    assert.throws(()=>deposit(dir,'bad',[]));assert.throws(()=>deposit(dir,a,[{id,total:-4}]));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('stage-specific lifts, rails and fragile decks move, and block placement is deterministic',()=>{
  for(const stage of [1,2,3]){
    const r=new C.Run(C.freshProfile(),C.seeded(123),()=>{},stage),p=r.course.platforms.find(d=>d.high);
    const initial={...p};p.x=90;r.player.support=p;r.player.y=p.y;
    if(stage===3)p.fuse=.1;
    r.update(.05);if(stage===1)assert.notEqual(p.x+r.course.scroll,90);
    if(stage===2)assert.notEqual(p.y,initial.y);
    if(stage===3){tick(r,.12);assert.ok(p.off>0);}
  }
});
for(const [i,stage] of C.stages.entries())test(stage.id+' runs past the old finish line without ending, with ordinary inputs and repeated triage',()=>{
  const r=new C.Run(C.freshProfile(),C.seeded(41),()=>{},i);r.lives=999; // this test checks endless progress, not survival
  const puzzles=new Set();
  for(let frame=0;frame<60*420 && ['running','puzzle','doorMiss'].includes(r.state) && r.distance<stage.length+200;frame++){
    if(r.state==='running'){
      if(r.course.shots.some(s=>Math.abs(s.x-r.player.x)<95 && Math.abs(s.y-r.player.y+24)<65)){
        if(r.cooldown===0)r.dash();else if(r.dashTime<=0 && r.player.grounded)r.jump();
      }
    }else if(r.state==='puzzle'){puzzles.add(r.puzzle.kind);playTriage(r);}
    r.update(1/60,true);
  }
  assert.ok(['running','puzzle','doorMiss'].includes(r.state),'run has not ended: '+r.state);assert.ok(r.distance>stage.length,'passed the old finish line');assert.ok(r.heals>=4);
  assert.ok(r.elapsed>90);assert.ok(puzzles.size>=3);assert.equal(r.profile.clears,0);
  console.log(stage.id,Math.round(r.elapsed)+'s',r.heals+' rescues',r.coins+' coins');
});

test('slide: hold down on the ground to slide, it slows over time and force-stops at 3 s',()=>{
  const r=road();r.course.platforms=[];r.down(true);assert.ok(r.sliding>0,'slide starts');
  tick(r,1);const v1=r.velocity;assert.ok(v1<260,'slower than cruise');tick(r,1);assert.ok(r.velocity<v1,'keeps slowing');
  tick(r,1.1);assert.equal(r.sliding,0,'forced stop at 3 s');tick(r,.5);assert.equal(r.sliding,0,'no restart while still held');
  r.down(false);r.down(true);assert.ok(r.sliding>0,'re-press starts a new slide');
});
test('slide: releasing ends it, and the hitbox is lower while sliding',()=>{
  const r=road();r.course.platforms=[];const head={x:r.player.x-5,y:C.FLOOR-34,w:10,h:6};
  assert.ok(r.touches(head),'standing runner touches a head-height box');
  r.down(true);assert.ok(!r.touches(head),'sliding runner passes under it');tick(r,.3);r.down(false);assert.equal(r.sliding,0);
});
test('slide: holding down in the air ground-pounds, then slides on landing',()=>{
  const r=road();r.course.platforms=[];r.jump();tick(r,.15,true);r.down(true);assert.ok(r.pounding);
  tick(r,.6);assert.ok(r.player.grounded);assert.ok(r.sliding>0,'slide begins on contact');
});

test('passing a cache door slows time once for 1 real second, and the door range is wider',()=>{
  const r=road();r.door={x:r.player.x+60};tick(r,.02);assert.ok(r.slowmo>0.9,'slow-motion starts near the door');
  assert.ok(r.nearDoor||Math.abs(r.door.x-r.player.x)<62,'wider entry range');
  const d0=r.distance;tick(r,.2);const slowGain=r.distance-d0;
  tick(r,1);assert.equal(r.slowmo,0,'ends after 1 s');tick(r,.65);const d1=r.distance;tick(r,.2);assert.ok(r.distance-d1>slowGain*2,'normal speed is clearly faster');
  r.door={x:r.player.x+60,slowed:true};tick(r,.02);assert.equal(r.slowmo,0,'each door slows time only once');
});
