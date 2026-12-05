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
test('all 24 crew and outfit combinations are available with an empty wallet', () => {
  const p = C.freshProfile();
  C.setLevel(p, 'shield', 2);
  const expected = C.stats(p);
  for (const c of C.CHARACTERS) {
    assert.ok(C.selectCharacter(p, c.id));
    for (const s of C.SKINS) {
      assert.ok(C.equipSkin(p, s.id));
      assert.equal(p.equipped[c.id], s.id);
      assert.deepEqual(C.stats(p), expected);
    }
  }
  assert.equal(p.wallet, 0);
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
  p.wallet=700;p.stage=3;
  C.equipSkin(p,'night');C.selectCharacter(p,'kai');C.equipSkin(p,'replicant');C.setLevel(p,'magnet',2);
  assert.ok(C.save(store,p));assert.deepEqual(C.load(store).profile,p);
});
test('malformed saves and unavailable storage recover without crashing', () => {
  const store = memory(); store.setItem(C.KEY, '{oops'); assert.ok(C.load(store).warning);
  const bad = { getItem() { throw Error(); }, setItem() { throw Error(); } };
  assert.deepEqual(C.load(bad).profile, C.freshProfile()); assert.equal(C.save(bad, C.freshProfile()), false);
});
test('old ownership lists do not gate new selections and invalid legacy data is bounded', () => {
  const p = C.sanitize({version:1, wallet:-4, selected:'mako', characters:['rian'], skins:['base'], equipped:{kai:'night',el:'fake'}, upgrades:{shield:999, magnet:'6'}, unlocked:1});
  assert.equal(p.selected,'mako');assert.equal(p.equipped.kai,'night');assert.equal(p.equipped.el,undefined);
  assert.equal(p.wallet,0);assert.equal(p.upgrades.shield,3);assert.equal(p.upgrades.magnet,0);assert.equal(p.stage,1);
  for(let i=0;i<C.stages.length;i++)assert.equal(new C.Run(p,Math.random,()=>{},i).stageIndex,i);
});
function clearRoad(r) {
  r.course.platforms=[];r.course.hazards=[];r.course.pickups=[];r.course.nextX=1e8;r.nextPatientAt=1e8;
}
function road(stage=0){const r=new C.Run(C.freshProfile(),C.seeded(741),()=>{},stage);clearRoad(r);return r;}
function veinSolution(board){
  const spiral=[0,1,2,3,4,9,14,19,24,23,22,21,20,15,10,5,6,7,8,13,18,17,16,11,12];
  for(const flip of [false,true])for(let turns=0;turns<4;turns++){
    const oriented=spiral.map(id=>{let x=id%5,y=Math.floor(id/5);if(flip)x=4-x;for(let i=0;i<turns;i++)[x,y]=[4-y,x];return y*5+x;});
    const paths=[oriented.slice(0,7),oriented.slice(7,16),oriented.slice(16)];
    if(paths.every((path,i)=>path[0]===board.pairs[i][0]&&path.at(-1)===board.pairs[i][1]))return paths;
  }
  assert.fail('Missing vessel route');
}
function playTriage(r){
  const q=r.puzzle;
  if(q.kind==='pulse'){
    if(Math.abs(r.pulsePhase()-.62)<.04)r.input(0);
  } else if(q.kind==='circuit'){
    for(let a=0;a<9;a++)for(let b=0;b<9;b++){
      const tiles=q.tiles.slice();tiles[a]=C.rotate(tiles[a]);tiles[b]=C.rotate(tiles[b]);
      if(C.connected(tiles)){r.input(a);if(r.state==='puzzle')r.input(b);return;}
    }
    assert.fail('Unsolvable circuit');
  } else if(q.kind==='vein'){
    for(const path of veinSolution(q.veins))for(const cell of path)r.input(cell);
  } else if(q.elapsed>=q.sequence.length*.72+.3)r.input(q.sequence[q.hits]);
}
test('automatic pace starts without input, brakes without stopping, accelerates and returns to cruise',()=>{
  const r=road();tick(r,.6);assert.ok(r.distance>10);assert.equal(r.velocity,260);
  r.move(-1);tick(r,1);assert.equal(r.velocity,120);const slow=r.distance;tick(r,.5);assert.ok(r.distance>slow);
  r.move(1);tick(r,1.1);assert.equal(r.velocity,400);r.move(0);tick(r,1);assert.equal(r.velocity,260);
  r.move(0,true);tick(r,1);assert.equal(r.velocity,400);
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
  r.pause();const remaining=r.boost;tick(r,2);assert.equal(r.boost,remaining);r.resume();tick(r,5);assert.equal(r.velocity,260);assert.equal(p.wallet,1);
  const store=memory();C.save(store,p);assert.equal(C.load(store).profile.wallet,1);
});
test('automatic contact starts one puzzle, freezes the road, counts down the patient and resumes the run',()=>{
  const r=road();r.spawnPatient(400,false);tick(r,.85);assert.equal(r.state,'puzzle');const distance=r.distance,t=r.patient.time;
  r.update(.5);assert.equal(r.distance,distance);assert.equal(r.patient.time,t-.5);r.pause();r.update(12);assert.equal(r.patient.time,t-.5);
  r.resume();for(let i=0;i<400&&r.state==='puzzle';i++){playTriage(r);r.update(1/60);}
  assert.equal(r.state,'running');assert.equal(r.heals,1);assert.equal(r.credits,5);tick(r,.5);assert.ok(r.distance>distance);
});
test('a missed elevated patient does not halt scrolling, and a heavy timeout costs exactly one life',()=>{
  const r=road();const platform={x:205,y:C.FLOOR-140,w:140};r.course.platforms.push(platform);r.spawnPatient(250,true,'circuit',platform);
  tick(r,1);assert.equal(r.state,'running');const at=r.distance;r.patient.time=.01;tick(r,.5);
  assert.equal(r.lives,2);assert.equal(r.patient,null);assert.ok(r.distance>at);
  r.spawnPatient(r.player.x,false);r.update(.01);r.patient.time=.01;r.update(.03);assert.equal(r.state,'running');assert.equal(r.puzzle,null);assert.equal(r.lives,2);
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
test('vault is optional, has its own timer, and pays once',()=>{
  const r=road();r.door={x:r.player.x};assert.ok(r.interact());assert.equal(r.puzzle.duration,30);tick(r,3.5);
  for(const n of r.puzzle.sequence)r.input(n);assert.equal(r.heals,0);assert.equal(r.credits,35);assert.equal(r.state,'running');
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
for(const [i,stage] of C.stages.entries())test(stage.id+' completes a full distance stage with ordinary inputs and repeated triage',()=>{
  const r=new C.Run(C.freshProfile(),C.seeded(41),()=>{},i);
  const puzzles=new Set();
  for(let frame=0;frame<60*420 && ['running','puzzle'].includes(r.state);frame++){
    if(r.state==='running'){
      if(r.course.shots.some(s=>Math.abs(s.x-r.player.x)<95 && Math.abs(s.y-r.player.y+24)<65)){
        if(r.cooldown===0)r.dash();else if(r.dashTime<=0 && r.player.grounded)r.jump();
      }
    }else{puzzles.add(r.puzzle.kind);playTriage(r);}
    r.update(1/60,true);
  }
  assert.equal(r.state,'won');assert.equal(r.distance,stage.length);assert.ok(r.heals>=4);
  assert.ok(r.elapsed>90);assert.ok(puzzles.size>=3);assert.equal(r.profile.clears,1);
  console.log(stage.id,Math.round(r.elapsed)+'s',r.heals+' rescues',r.coins+' coins');
});
