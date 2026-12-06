/* Shared rules: cosmetics never participate in physics or upgrade calculations. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NeonCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {stages, Course, METRES_PER_PIXEL} = typeof module === 'object' && module.exports ? require('./course.js') : globalThis.BlueCourse;
  const KEY = 'neon-drift.save.v1';
  const W = 960, H = 440, FLOOR = 365;
  const CHARACTERS = [
    { id: 'rian', name: 'Reina', ko: '레이나', color: '#ffc66b', portrait: [1048, 76, 147, 154], sprite: [44, 483, 120, 134] },
    { id: 'kai', name: 'David', ko: '데이비드', color: '#66dfff', portrait: [1216, 76, 139, 154], sprite: [207, 485, 119, 132] },
    { id: 'el', name: 'Lucy', ko: '루시', color: '#ee91e8', portrait: [1372, 76, 138, 154], sprite: [363, 488, 119, 129] },
    { id: 'mako', name: 'Mako', ko: '마코', color: '#f18ba2', portrait: [1528, 76, 136, 154], sprite: [496, 478, 132, 139] }
  ];
  // These variants are taken directly from the supplied board, not new designs.
  const SKINS = [
    { id: 'base', name: '기본', character: null, sprite: null },
    { id: 'night', name: '야간 요정', character: 'rian', sprite: [166, 733, 97, 127] },
    { id: 'street', name: '네온 스트리트', character: 'rian', sprite: [289, 732, 109, 130] },
    { id: 'security', name: '기업 보안복', character: 'el', sprite: [422, 732, 99, 129] },
    { id: 'replicant', name: '레플리컨트', character: 'el', sprite: [549, 732, 99, 129] },
    { id: 'retro', name: '레트로 픽셀', character: null, sprite: [672, 732, 100, 129] }
  ];
  const UPGRADES = [
    { id: 'shield', max: 3 },
    { id: 'magnet', max: 3 },
    { id: 'thruster', max: 3 },
    { id: 'decoder', max: 3 }
  ];
  const int = (v, max = 999999999) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NPC_TREATMENTS = ['pulse','circuit','vein','maze','blood','energy','wave'];
  function freshProfile() {
    return { version: 1, wallet: 0, earned: 0, best: 0, runs: 0, hacks: 0,
      patientPuzzleCycle: [], selected: 'rian', equipped: {}, stage: 0, owned: { skin: [], map: [], ability: [] }, stageRuns: {}, ability: null,
      upgrades: { shield: 0, magnet: 0, thruster: 0, decoder: 0 }, tutorialDone: false, muted: false, musicVolume: .60, effectsVolume: .15, reduced: false, lang: 'en', rescued: 0, clears: 0 };
  }
  function sanitize(data) {
    const p = freshProfile();
    if (!data || data.version !== 1) return p;
    for (const key of ['wallet', 'earned', 'best', 'runs', 'hacks', 'rescued', 'clears']) p[key] = int(data[key]);
    if (CHARACTERS.some(c => c.id === data.selected)) p.selected = data.selected;
    for (const kind of ['skin', 'map', 'ability']) {
      const list = Array.isArray(data.owned?.[kind]) ? data.owned[kind] : [];
      // Outfits are owned per crew member ('rian.night'); an older shared entry ('night') counts for the whole crew.
      const entries = kind === 'skin' ? list.flatMap(e => typeof e !== 'string' ? [] : e.includes('.') ? [e] : CHARACTERS.map(c => c.id + '.' + e)) : list;
      p.owned[kind] = [...new Set(entries.filter(e => kind === 'skin' ? validOutfit(e) : PRICES[kind][e] > 0))];
    }
    for (const s of stages) { const n = int(data.stageRuns?.[s.id]); if (n > 0) p.stageRuns[s.id] = n; }
    if (owns(p, 'ability', data.ability)) p.ability = data.ability;
    if (Array.isArray(data.patientPuzzleCycle)) {
      p.patientPuzzleCycle = [...new Set(data.patientPuzzleCycle.filter(kind => NPC_TREATMENTS.includes(kind)))];
    }
    for (const c of CHARACTERS) {
      const id = data.equipped?.[c.id];
      if (SKINS.some(s => s.id === id) && owns(p, 'skin', id, c.id)) p.equipped[c.id] = id;
    }
    for (const u of UPGRADES) p.upgrades[u.id] = int(data.upgrades?.[u.id], u.max);
    p.stage = int(data.stage ?? data.unlocked, stages.length - 1);
    if (!owns(p, 'map', stages[p.stage].id)) p.stage = 0;
    p.lang = data.lang === 'ko' ? 'ko' : 'en';
    p.muted = data.muted === true;
    for (const key of ['musicVolume','effectsVolume']) {
      if (Number.isFinite(data[key])) p[key] = clamp(data[key],0,1);
    }
    p.reduced = data.reduced === true;
    p.tutorialDone = data.tutorialDone === true;
    return p;
  }
  function load(storage, key = KEY) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return { profile: freshProfile(), warning: '' };
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1) throw new Error('Unsupported save');
      return { profile: sanitize(parsed), warning: '' };
    } catch (_) { return { profile: freshProfile(), warning: '저장 기록을 읽지 못했습니다. 이번 세션은 새 기록으로 시작합니다.' }; }
  }
  function save(storage, profile, key = KEY) {
    try { storage.setItem(key, JSON.stringify(profile)); return true; } catch (_) { return false; }
  }
  function stats(profile) {
    const u = profile.upgrades;
    return { drop: .12 + u.shield * .07, window: .14 + u.magnet * .025, boost: 5 + u.thruster * .55, extraTime: u.decoder * 1.5 };
  }
  function setLevel(profile, id, level) {
    const gear = UPGRADES.find(item => item.id === id);
    if (!gear || !Number.isInteger(level) || level < 0 || level > gear.max) return false;
    profile.upgrades[id] = level;
    return true;
  }
  function selectCharacter(profile, id) {
    if (!CHARACTERS.some(c => c.id === id)) return false;
    profile.selected = id;
    return true;
  }
  function equipSkin(profile, id) {
    if (!SKINS.some(s => s.id === id) || !owns(profile, 'skin', id, profile.selected)) return false;
    profile.equipped[profile.selected] = id;
    return true;
  }
  // Equip an outfit on a named crew member (the crew screen's outfit wheel), without changing who is on duty.
  // Market (prices agreed 5 Dec, docs/DESIGNS.md section 8). Free items are always owned.
  const PRICES = { skin: { base: 0, street: 900, night: 1800, security: 2700, replicant: 3000, retro: 4200 },
    map: { rainline: 0, kitsune: 4500, jade: 9000, solstice: 15000 },
    // Special abilities: PLACEHOLDER prices until the abilities are designed.
    ability: { rainline: 3000, kitsune: 3000, jade: 3000, solstice: 3000 } };
  // Special abilities: one per district, usable in every map once bought; one equipped at a time, fired with E.
  // Unlocked for purchase after UNLOCK_RUNS runs in that district. Effects and cooldowns are placeholders for now.
  const UNLOCK_RUNS = 5;
  // Rainline Overclock (5 s time slow), Kitsune Ronin Guard (5 s katana block), Jade Singularity Jump (skip 350 m),
  // Solstice Scrap Bomb (clears every obstacle and platform, none spawn for 5 s).
  const ABILITIES = [{ id: 'rainline', cooldown: 25 }, { id: 'kitsune', cooldown: 25 }, { id: 'jade', cooldown: 30 }, { id: 'solstice', cooldown: 45 }];
  const abilityUnlocked = (profile, id) => (profile.stageRuns?.[id] || 0) >= UNLOCK_RUNS;
  function equipAbility(profile, id) { if (!owns(profile, 'ability', id)) return false; profile.ability = id; return true; }
  const validOutfit = entry => { const [c, s] = String(entry).split('.'); return CHARACTERS.some(x => x.id === c) && PRICES.skin[s] > 0; };
  // Outfits are bought per crew member: pass the character for kind 'skin'.
  function owns(profile, kind, id, character) {
    const price = PRICES[kind]?.[id];
    if (price === 0) return true;
    if (!(price > 0)) return false;
    const key = kind === 'skin' ? character + '.' + id : id;
    return Boolean(profile.owned?.[kind]?.includes(key));
  }
  // Returns the price paid, or 0 when the item is unknown, already owned or unaffordable.
  function buy(profile, kind, id, character) {
    const price = PRICES[kind]?.[id];
    if (!(price > 0) || owns(profile, kind, id, character) || profile.wallet < price) return 0;
    if (kind === 'ability' && !abilityUnlocked(profile, id)) return 0;
    if (kind === 'skin' && !CHARACTERS.some(c => c.id === character)) return 0;
    profile.owned = profile.owned || { skin: [], map: [], ability: [] };
    profile.owned[kind] = [...(profile.owned[kind] || []), kind === 'skin' ? character + '.' + id : id];
    profile.wallet -= price;
    return price;
  }
  function equipFor(profile, characterId, skinId) {
    if (!CHARACTERS.some(c => c.id === characterId) || !SKINS.some(s => s.id === skinId) || !owns(profile, 'skin', skinId, characterId)) return false;
    profile.equipped[characterId] = skinId;
    return true;
  }
  function seeded(seed) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
  function circleRect(x, y, radius, rect) {
    return Math.hypot(x - clamp(x, rect.x, rect.x + rect.w), y - clamp(y, rect.y, rect.y + rect.h)) < radius;
  }
  // Pipe ports, clockwise from north. Power enters tile 0 from the left and leaves the last tile to the right.
  // Power Reroute (Rhea): a 4x4 grid; rotate tiles to link POWER IN (top left) to MED-KIT OUT (bottom right).
  const N = 1, E = 2, S = 4, WEST = 8;
  function rotate(mask) { return ((mask << 1) & 15) | (mask >> 3); }
  const sideOf = tiles => Math.round(Math.sqrt(tiles.length));
  function energized(tiles) {
    const n = sideOf(tiles), seen = new Set();
    if (!(tiles[0] & WEST)) return seen;
    const queue = [0];
    while (queue.length) {
      const i = queue.pop();
      if (seen.has(i)) continue;
      seen.add(i);
      for (const [port, opposite, j, valid] of [[N,S,i-n,i>=n],[E,WEST,i+1,i%n<n-1],[S,N,i+n,i<n*(n-1)],[WEST,E,i-1,i%n>0]]) {
        if (valid && (tiles[i] & port) && (tiles[j] & opposite)) queue.push(j);
      }
    }
    return seen;
  }
  function connected(tiles) { const last = tiles.length-1; return energized(tiles).has(last) && Boolean(tiles[last] & E); }
  function circuit(random, n = 4) {
    // A random route (right and down moves) from the top-left tile to the bottom-right tile.
    const route = [0]; let x = 0, y = 0;
    while (x < n-1 || y < n-1) { if (y === n-1 || (x < n-1 && random() < .5)) x++; else y++; route.push(y*n+x); }
    const pieces = [E|WEST, N|S, N|E, E|S, S|WEST, WEST|N, N|E|S, E|S|WEST];
    const tiles = Array.from({length:n*n}, () => pieces[Math.floor(random()*pieces.length)]);
    const port = delta => ({1:E, '-1':WEST, [n]:S, [-n]:N})[delta];
    route.forEach((i,k) => { tiles[i] = (k ? port(route[k-1]-i) : WEST) | (k+1 < route.length ? port(route[k+1]-i) : E); });
    const solution = tiles.slice();
    // Break the route: turn 3-4 route tiles one to three steps away from their working orientation.
    const chosen = new Set(), breaks = 3 + Math.floor(random()*2);
    while (chosen.size < breaks) chosen.add(route[Math.floor(random()*route.length)]);
    for (const i of chosen) { const turns = 1 + Math.floor(random()*3); for (let t=0;t<turns;t++) tiles[i] = rotate(tiles[i]); }
    if (connected(tiles)) tiles[0] = rotate(tiles[0]);
    tiles.solution = solution;
    return tiles;
  }
  // Split a continuous 5×5 route into disjoint vessels, then rotate or mirror the board.
  // Vein Connect: a random route through every cell (serpentine start, then many random "backbite" moves,
  // which always keep it a route through all cells), cut into vessels of random lengths. Light: 5x5 with 3
  // vessels; critical: 6x6 with 4. The route itself is kept as the solution.
  function veinBoard(random, size=5, count=3) {
    const n=size,total=n*n,minLength=4;
    let route=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++)route.push(y*n+(y%2?n-1-x:x));
    const around=c=>{const x=c%n,y=Math.floor(c/n);return [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].filter(([a,b])=>a>=0&&b>=0&&a<n&&b<n).map(([a,b])=>b*n+a);};
    for(let k=0;k<total*30;k++){
      if(random()<.5)route.reverse();
      const options=around(route.at(-1)).filter(c=>c!==route.at(-2));
      const i=route.indexOf(options[Math.floor(random()*options.length)]);
      route=route.slice(0,i+1).concat(route.slice(i+1).reverse());
    }
    let cuts;
    do{cuts=Array.from({length:count-1},()=>minLength+Math.floor(random()*(total-2*minLength+1))).sort((a,b)=>a-b);}
    while(![0,...cuts,total].every((v,i,list)=>i===0||v-list[i-1]>=minLength));
    const solution=[0,...cuts].map((from,i)=>route.slice(from,[...cuts,total][i]));
    return {size:n,pairs:solution.map(s=>[s[0],s.at(-1)]),paths:solution.map(()=>[]),active:-1,solution};
  }
  // Neural Maze (Rhea's design): a 9x9 grid whose damaged (blocked) cells form a maze carved by a random
  // depth-first walk. Start and exit sit in opposite corners, so the exit is always reachable.
  function mazeBoard(random, size=9) {
    const at=(x,y)=>y*size+x, nodes=(size-1)/2, walls=Array(size*size).fill(true);
    const flip=random()<.5, swap=random()<.5, seen=new Set(['0,0']), stack=[[0,0]];
    walls[at(1,1)]=false;
    while(stack.length){
      const [cx,cy]=stack.at(-1);
      const next=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>[cx+dx,cy+dy]).filter(([x,y])=>x>=0&&y>=0&&x<nodes&&y<nodes&&!seen.has(x+','+y));
      if(!next.length){stack.pop();continue;}
      const [nx,ny]=next[Math.floor(random()*next.length)];
      seen.add(nx+','+ny);walls[at(2*nx+1,2*ny+1)]=false;walls[at(cx+nx+1,cy+ny+1)]=false;stack.push([nx,ny]);
    }
    const map=(x,y)=>{if(flip)x=size-1-x;if(swap)[x,y]=[y,x];return at(x,y);};
    const out=Array(size*size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++)out[map(x,y)]=walls[at(x,y)];
    return {size, walls:out, pos:map(1,1), exit:map(size-2,size-2), moves:0};
  }
  // Blood Flow Control (Rhea): three organs; required flows are multiples of 5 that sum to 100.
  function bloodBoard(random) {
    let req;
    do { const a=10+5*Math.floor(random()*9), b=10+5*Math.floor(random()*9); req=[a,b,100-a-b]; } while(req[2]<10||req[2]>60);
    const cur=req.slice(), wrong=new Set();
    while(wrong.size<2)wrong.add(Math.floor(random()*3));
    for(const i of wrong){let off;do{off=5*(Math.floor(random()*7)-3);}while(off===0||req[i]+off<0||req[i]+off>100);cur[i]=req[i]+off;}
    return {req,cur,sel:0};
  }
  // Implant Energy Balance (Rhea): four modules share 120 EU; move 10 EU at a time until each meets its target.
  function energyBoard(random) {
    let target;
    do { target=[0,0,0].map(()=>10*(1+Math.floor(random()*5))); target.push(120-target.reduce((a,b)=>a+b,0)); } while(target[3]<10||target[3]>60);
    const cur=target.slice();
    for(let k=0,moves=4+Math.floor(random()*3);k<moves;k++){const a=Math.floor(random()*4),b=Math.floor(random()*4);if(a!==b&&cur[a]>=10){cur[a]-=10;cur[b]+=10;}}
    if(cur.every((c,i)=>c===target[i])){cur[0]-=10;cur[1]+=10;}
    return {target,cur,src:-1,moves:0};
  }
  // Neural Signal Repair (Rhea): match the damaged wave to the healthy one with three sliders (each 0-4).
  function waveBoard(random) {
    const target=[0,1,2].map(()=>Math.floor(random()*5));
    let cur;
    do { cur=target.map(t=>random()<.75?Math.floor(random()*5):t); } while(cur.filter((c,i)=>c!==target[i]).length<2);
    return {target,cur,sel:0};
  }
  function traceVein(board,cell,dragging=false) {
    const n=board.size||5;
    if(!Number.isInteger(cell)||cell<0||cell>=n*n)return false;
    // Pressing the loose end of an unfinished vessel picks it up again, so it can be dragged on to its partner.
    if(!dragging){const k=board.paths.findIndex((p,i)=>p.length>1&&p.at(-1)===cell&&!board.pairs[i].includes(cell));if(k>=0){board.active=k;return false;}}
    const end=board.pairs.findIndex(pair=>pair.includes(cell));
    const active=board.active, path=board.paths[active];
    board.blocked=null;
    const next=path?.length&&Math.abs(cell%n-path.at(-1)%n)+Math.abs(Math.floor(cell/n)-Math.floor(path.at(-1)/n))===1;
    if(path && path.at(-1)===cell)return false;
    if(end!==-1 && (end!==active || !path?.length)){
      if(!dragging){board.paths[end]=[cell];board.active=end;}
      else if(next&&end!==active)board.blocked=cell;
      return false;
    }
    if(!path?.length)return false;
    const previous=path.at(-1);
    if(Math.abs(cell%n-previous%n)+Math.abs(Math.floor(cell/n)-Math.floor(previous/n))!==1)return false;
    if(board.paths.some((v,i)=>i!==active && v.includes(cell))){board.blocked=cell;return false;}
    const seen=path.indexOf(cell);
    if(seen>=0)path.splice(seen+1);
    else path.push(cell);
    if(end===active && cell!==path[0])board.active=-1;
    return board.paths.reduce((sum,p)=>sum+p.length,0)===n*n &&
      board.paths.every((p,i)=>p.length>1 && board.pairs[i].includes(p.at(-1)));
  }
  const CARE_RANGE = 48;
  const NET_TRIAL_SECONDS = 15;
  const DOOR_SLOW_SECONDS = 1;
  const DOOR_BUFFER = 200; // invisible free space on each side of a net door (px)
  class Run {
    constructor(profile, random = Math.random, notify = () => {}, startStage = profile.stage) {
      this.profile = profile;
      this.startBest = profile.best || 0; // best distance before this run, for the new-record sequence
      this.random = random;
      this.notify = notify;
      this.stats = stats(profile);
      this.state = 'running';
      this.stageIndex = int(startStage, stages.length - 1);
      this.course = new Course(this.stageIndex, this.random);
      this.player = {x:180,y:FLOOR,vy:0,grounded:true,support:null};
      this.sight = 485;
      this.time = 0;
      this.elapsed = 0;
      this.finish = Infinity;
      this.ramp = true;
      this.cruise = this.paceAt(0);
      this.airJump = true;
      this.sprinting = false;
      this.boost = 0;
      this.boostCoinClock = 0;
      this.timeSlow = 0;
      this.overclockCoinGap = 0;
      this.boostCoinN = 0;
      this.nextBoostAt = 15 + this.random()*5;
      this.finish = Infinity;
      this.grace = .09;
      this.jumpBuffer = 0;
      this.fallThrough = 0;
      this.protection = 0;
      this.coins = 0;
      this.moveAxis=0;this.velocity=this.cruise;this.facing=1;this.stride=0;this.legPhase=0;this.slidePose=0;this.slidePoseVelocity=0;this.dustDistance=0;
      this.dashTime = 0;
      this.cooldown = 0;
      this.pounding = false;
      this.slowmo = 0;
      this.hurtFlash = 0;
      this.netRun = null;
      this.recovered = null;
      // Net doors by distance, each type on its own randomly varied gap: blue about every 600 m (500-700),
      // red about every 1,000 m (850-1,150).
      this.nextBlueMark = this.doorGap('blue'); this.nextRedMark = this.doorGap('red');
      this.netCarry = 0;
      this.heartBreak = 0;
      this.sliding = 0;
      this.downHeld = false;
      this.slideLock = false;
      this.stun = 0;
      this.lives = 3;
      this.distance = 0;
      this.heals = 0;
      this.credits = 0;
      this.calls = 0;
      this.patient = null;
      this.nextPatientAt = 2050;
      this.nextDoor = 660;
      this.door = null;
      this.puzzle = null;

      profile.runs++;
      profile.stageRuns = profile.stageRuns || {};
      const sid = stages[this.stageIndex].id; profile.stageRuns[sid] = (profile.stageRuns[sid] || 0) + 1;
      this.abilityCooldown = 0;
      this.notify('save');
    }
    get district() { return this.stageIndex; }
    get nearPatient() {
      return this.patient && Math.abs(this.patient.x-this.player.x)<CARE_RANGE && Math.abs(this.player.y-this.patient.y)<53;
    }
    get nearDoor() {
      if (!this.door || this.door.missed) return false;
      const ahead = this.door.x - this.player.x;
      return ahead < 70 && ahead > -62 && this.player.y > FLOOR-80;
    }
    move(axis, sprint = false) {
      this.moveAxis = clamp(axis, -1, 1);
      this.sprinting = sprint;
    }
    jump() {
      if(this.state!=='running'||this.stun>0)return;
      this.jumpBuffer=.12;
      if(this.grace>0)this.launch();
      else if(this.airJump){this.airJump=false;this.launch();this.player.vy=-445;this.course.spark(this.player.x,this.player.y,'#c1eeff',8);this.notify('doubleJump');}
    }
    launch() {
      this.player.vy=-510;this.player.grounded=false;this.player.support=null;
      this.grace=0;this.jumpBuffer=0;this.toFloor=false;
      this.notify('jump');
    }
    drop() {
      if(this.state!=='running')return;
      if(!this.player.grounded){this.pound();return;}
      if(!this.player.support)return;
      this.fallThrough=.23;this.grace=0;this.jumpBuffer=0;
      this.player.y+=3;this.player.vy=90;this.player.grounded=false;this.player.support=null;this.notify('platformDrop');
    }
    down(held) {
      if(held && !this.downHeld){
        this.downHeld=true;
        const quick=this.elapsed-(this.lastDownAt??-9)<.3;this.lastDownAt=this.elapsed;
        if(this.state!=='running')return;
        // Double-tap down: drop through every platform straight to the street.
        if(quick && !(this.player.grounded && !this.player.support)){this.streetDrop();return;}
        if(this.player.grounded && this.player.support)this.drop();
        else if(this.player.grounded)this.startSlide();
        else this.pound();
      } else if(!held && this.downHeld){
        this.downHeld=false;this.slideLock=false;
        if(this.sliding>0)this.endSlide();
      }
    }
    streetDrop() {
      const p=this.player;this.toFloor=true;this.jumpBuffer=0;this.grace=0;
      if(p.grounded&&p.support){p.y+=3;p.grounded=false;p.support=null;}
      this.pounding=true;p.vy=Math.max(p.vy,900);this.course.spark(p.x,p.y-20,'#7fe6ff',10);this.notify('streetDrop');
    }
    startSlide() {
      if(this.state!=='running'||this.slideLock||this.sliding>0||!this.player.grounded)return;
      this.sliding=1e-6;this.slideLock=true;this.notify('slide');
    }
    endSlide() {this.sliding=0;}
    // Team runner animation: a critically damped spring eases the body into and out of the slide pose,
    // and dust is kicked up every 12 px while sliding.
    updateSlideAnim(travel,dt) {
      const p=this.player, low=this.sliding>0;
      const target=Number(low), omega=low?30:26, error=this.slidePose-target;
      const slope=this.slidePoseVelocity+omega*error, decay=Math.exp(-omega*dt);
      this.slidePose=target+(error+slope*dt)*decay;
      this.slidePoseVelocity=(this.slidePoseVelocity-omega*slope*dt)*decay;
      if(Math.abs(this.slidePose-target)<.001&&Math.abs(this.slidePoseVelocity)<.04){this.slidePose=target;this.slidePoseVelocity=0;}
      if(!low||this.profile.reduced){this.dustDistance=0;return;}
      this.dustDistance+=travel;
      while(this.dustDistance>=12){this.dustDistance-=12;this.course.kickDust(p.x-9-this.dustDistance,p.y-1,this.velocity);}
    }
    pound() {
      if(this.state!=='running'||this.player.grounded||this.pounding)return;
      this.pounding=true;this.player.vy=Math.max(this.player.vy,900);this.jumpBuffer=0;
      this.course.spark(this.player.x,this.player.y-20,'#a5b9ff',8);this.notify('pound');
    }
    touches(rect) {const s=this.sliding>0;return circleRect(this.player.x,this.player.y-(s?9:19),s?9:14,rect);}
    impact(projectile=false) {
      if(this.guard>0&&this.state==='running'){this.parry=.25;this.notify('parry');return;}
      if(this.protection>0||this.boost>0||this.state!=='running')return;
      // Every obstacle or shot: -1 heart, half speed for 1 s, 2 s of invincibility (blinking), a red flash and a heart-break effect.
      this.stun=1;this.protection=2;this.hurtFlash=.12;
      this.course.spark(this.player.x,this.player.y-20,'#ffb985');
      if(this.patient)this.patient.time=Math.max(.01,this.patient.time-1.5);
      this.loseLife(projectile?'shotHit':'stagger');
    }
    loseLife(key) {
      if(this.tutorial){this.notify(key);return;}
      this.lives=Math.max(0,this.lives-1);this.heartBreak=.8;
      if(this.lives===0){this.state='lost';this.notify('lost',key);}
      else this.notify(key);
      this.notify('save');
    }
    incident(x) {
      if(this.tutorial||this.patient || this.boost>0 || this.distance<250 || this.random()>=.20 || this.nextPatientAt-this.course.scroll<1700) return;
      this.spawnPatient(Math.max(W+60,x),false);
      this.notify('incident');
    }
    // World effects (boost, net door events, and any future ones) lock character abilities.
    // Basic movement (jump, double jump, slide, ground pound) is not an ability and stays available.
    // Add new world effects here; every character ability (dash now, character-specific ones later) must check abilitiesLocked.
    get worldEffectActive() { return this.boost>0 || Boolean(this.netRun); }
    get abilitiesLocked() { return this.worldEffectActive; }
    // The equipped special ability (E): goes on its own cooldown; locked during world effects like dash.
    useAbility() {
      const def=ABILITIES.find(a=>a.id===this.profile.ability);
      if(!def||this.state!=='running'||this.abilityCooldown>0||this.stun>0||this.abilitiesLocked)return false;
      this.abilityCooldown=def.cooldown;this.notify('ability');
      if(def.id==='rainline'){
        this.timeSlow=5;this.overclockCoinGap=0;
        // Buffered secondary barriers fade to their spent state without moving under the player.
        for(const h of this.course.hazards)if(h.secondary && h.x>this.player.x)h.hit=true;
      }
      else if(def.id==='kitsune')this.guard=5;
      else if(def.id==='jade'){this.state='warp';this.warp={t:0,skipped:false};if(this.sliding>0)this.endSlide();}
      else if(def.id==='solstice'){this.state='bomb';this.bomb={t:0,blown:false};}
      return true;
    }
    // Singularity Jump: portal opens (0-0.7 s), hyperspace while 350 m are skipped (0.7-1.9 s), exit portal (1.9-2.2 s),
    // then 1 s of invincibility. The world is frozen throughout.
    warpStep(dt) {
      const W=this.warp;W.t+=dt;
      if(W.t>=.7&&!W.skipped){W.skipped=true;
        const px=350/METRES_PER_PIXEL;for(let moved=0;moved<px;){const s=Math.min(200,px-moved);this.course.move(s,.016);moved+=s;}
        this.distance=Math.min(this.finish,this.course.scroll*METRES_PER_PIXEL);this.profile.best=Math.max(this.profile.best,Math.floor(this.distance));
        this.patient=null;this.recovered=null;this.deadPatient=null;this.door=null;this.doorPrompt=null;this.course.shots=[];
        this.nextPatientAt=Math.max(this.nextPatientAt,this.course.scroll+1200);
        while(this.nextBlueMark<this.distance)this.nextBlueMark+=this.doorGap('blue');while(this.nextRedMark<this.distance)this.nextRedMark+=this.doorGap('red');
        const p=this.player;this.course.hazards=this.course.hazards.filter(h=>h.x+h.w<p.x-60||h.x>p.x+360);
        p.y=FLOOR;p.vy=0;p.grounded=true;p.support=null;this.notify('warped');}
      if(W.t>=2.2){this.state='running';this.warp=null;this.protection=Math.max(this.protection,1);}
    }
    // Scrap Bomb: the game pauses; the bomb drops in and its fuse burns (0-1.45 s), then it blows: every obstacle and
    // platform shatters into falling debris, shots vanish, and no obstacles or platforms spawn for 5 s.
    bombStep(dt) {
      const B=this.bomb;B.t+=dt;
      if(B.t>=1.45&&!B.blown){B.blown=true;const c=this.course,acc=stages[this.stageIndex].accent;
        for(const h of c.hazards)this.shatter(h.x,h.y,h.w,h.h,['#ff7a3d','#ffd35c','#3a3f55'],6);
        for(const pl of c.platforms)if(pl.x<W+60&&pl.x+pl.w>-60)this.shatter(pl.x,pl.y,pl.w,10,[acc,'#2a3146','#8a93ab'],Math.max(4,Math.round(pl.w/18)));
        c.hazards=[];c.platforms=[];c.shots=[];c.hold=5;
        const p=this.player;if(p.support){p.support=null;p.grounded=false;}
        if(this.patient?.platform){this.patient.platform=null;this.patient.y=FLOOR;}
        this.notify('bomb');}
      if(B.t>=2.1){this.state='running';this.bomb=null;}
    }
    shatter(x,y,w,h,colours,n) {
      this.debris=this.debris||[];
      for(let i=0;i<n;i++)this.debris.push({k:Math.floor(this.random()*5),x:x+this.random()*w,y:y+this.random()*h,vx:(this.random()-.5)*260,vy:-60-this.random()*260,
        s:4+this.random()*8,rot:this.random()*6.28,vr:(this.random()-.5)*10,c:colours[i%colours.length],life:2.6});
    }
    stepDebris(dt,travel) {
      if(!this.debris?.length)return;
      for(const d of this.debris){d.vy+=900*dt;d.x+=d.vx*dt-travel;d.y+=d.vy*dt;d.rot+=d.vr*dt;d.life-=dt;}
      this.debris=this.debris.filter(d=>d.life>0&&d.y<H+40);
    }
    dash() {
      if (this.state!=='running' || this.cooldown>0 || this.stun>0 || this.abilitiesLocked) return;
      if(this.sliding>0)this.endSlide();this.dashTime=.36; this.cooldown=2;
      this.notify('dash');
    }
    pickPatientPuzzle() {
      const cycle=this.tutorial ? [] : this.profile.patientPuzzleCycle;
      // Keep the last treatment out of the first draw of the following round.
      const excluded=cycle.length===NPC_TREATMENTS.length ? cycle.slice(-1) : cycle;
      const available=NPC_TREATMENTS.filter(kind=>!excluded.includes(kind));
      return available[Math.floor(this.random()*available.length)];
    }
    spawnPatient(x, heavy, kind=null, platform=null) {
      const inRotation=kind===null && !this.tutorial;
      kind ??= this.pickPatientPuzzle();
      heavy ??= (kind==='vein' && this.random()<.5) || (kind==='circuit' && this.calls%2===0);
      this.calls++;
      const blocked=x=>this.course.hazards.some(h=>h.y+h.h>FLOOR-45&&h.x<x+55&&h.x+h.w>x-55)||(this.door&&x>this.door.x-DOOR_BUFFER-40&&x<this.door.x+DOOR_BUFFER+40)
        ||this.course.pickups.some(b=>b.kind==='boost'&&!b.taken&&Math.abs(b.x-x)<70);
      if(!platform)for(let tries=0;tries<60&&blocked(x);tries++)x+=30;
      this.patient={x, y:platform?.y??FLOOR, platform, offset:platform?x-platform.x:0,
        heavy, kind, inRotation, time:heavy?20:30, attempted:false, retry:0, person:this.calls%2};
    }
    dispatchPatient() {
      const ahead=this.nextPatientAt-this.course.scroll;
      if(this.patient || this.boost>0 || ahead>W+60)return;
      const order=this.calls;
      const platform=order%4===3?this.course.platforms.find(p=>!p.high&&p.x>W+20&&p.x<W+360):null;
      this.spawnPatient(platform?platform.x+platform.w*.5:W+60, null, null, platform);
      this.nextPatientAt=this.course.scroll+4200+(order%3)*280;
    }
    interact() {
      if(this.state!=='running')return false;
      if(this.nearDoor){this.startNetRun(this.door.kind||'blue');return true;}
      const patient=this.patient;
      if(!patient || !(this.nearPatient || patient.retry>0))return false;
      const kind=patient.kind;
      if(patient.inRotation && !patient.attempted){
        const cycle=this.profile.patientPuzzleCycle;
        if(cycle.length===NPC_TREATMENTS.length)cycle.length=0;
        cycle.push(kind);
      }
      this.slowmo=0;patient.attempted=true;patient.retry=0;
      const duration=({pulse:12,circuit:15,vein:15,sequence:10,maze:8,blood:12,energy:18,wave:15}[kind]||10)+(kind==='vein'&&patient?.heavy?7:0)+this.stats.extraTime;
      this.puzzle = {kind, vault:false, duration, left:duration, elapsed:0, hits:0,
        tiles:kind==='circuit'?circuit(this.random):[], veins:kind==='vein'?veinBoard(this.random,patient?.heavy?6:5,patient?.heavy?4:3):null, maze:kind==='maze'?mazeBoard(this.random):null, blood:kind==='blood'?bloodBoard(this.random):null, energy:kind==='energy'?energyBoard(this.random):null, wave:kind==='wave'?waveBoard(this.random):null, lastBeat:-1, misses:0,
        period:60/(this.patient?.heavy?110:70),
        sequence:Array.from({length:3},()=>Math.floor(this.random()*4))};
      this.state='puzzle'; this.notify('puzzle'); return true;
    }
    pulsePhase() { return (this.puzzle.elapsed % this.puzzle.period)/this.puzzle.period; }
    // Pulse rules. Light: 3 tries, progress kept on a miss, and the timing zone narrows after each hit.
    // Critical: 3 hits in a row (a miss resets them), only 1 miss allowed, full-width zone.
    pulseWindow() { const q=this.puzzle,w=this.stats.window; return this.patient?.heavy?w:w*[1,.75,.55][Math.min(2,q.hits)]; }
    pulseTries() { return this.patient?.heavy?2:3; }
    input(n,dragging=false) {
      if (this.state!=='puzzle') return;
      const q=this.puzzle;
      if (q.kind==='pulse') {
        const beat=Math.floor(q.elapsed/q.period);
        if (q.lastBeat===beat) return;
        q.lastBeat=beat;
        if (Math.abs(this.pulsePhase()-.62)>this.pulseWindow()) {if(this.patient?.heavy)q.hits=0;if(++q.misses>=this.pulseTries())this.fail();else this.penalty('miss');return;}
        q.hits++; if(q.hits===3) this.success(); else this.notify('beat');
      } else if (q.kind==='circuit') {
        if (!Number.isInteger(n)||n<0||n>=q.tiles.length) return;
        const lit=energized(q.tiles).size;q.tiles[n]=rotate(q.tiles[n]);
        if (connected(q.tiles)) this.success(); else if(energized(q.tiles).size<lit) this.notify('wrong'); else this.notify('turn');
      } else if(q.kind==='vein') {
        const board=q.veins, strand=board.paths[board.active], tail=strand?.at(-1);
        if(traceVein(board,n,dragging))this.success();
        else if(board.blocked!=null){
          if(board.blocked!==board.lastBlocked){board.lastBlocked=board.blocked;this.notify('wrong');}
        }else{
          board.lastBlocked=null;
          if(tail!==n){
            if(strand && board.active===-1 && strand.at(-1)===n)this.notify('veinLinked');
            else if(board.paths[board.active]?.at(-1)===n)this.notify('step');
          }
        }
      } else if(q.kind==='blood') {
        // n = valve*2 + (1 open, 0 close), 5% per press. Win when every organ matches its required flow.
        const b=q.blood, v=Math.floor(n/2); if(!Number.isInteger(n)||v<0||v>2) return;
        b.sel=v; const was=b.cur[v]; b.cur[v]=Math.max(0,Math.min(100,b.cur[v]+(n%2?5:-5)));
        if(b.cur[v]===was){this.notify('wrong');return;}
        if(b.cur.every((c,i)=>c===b.req[i])) this.success(); else this.notify('turn');
      } else if(q.kind==='energy') {
        // n = module. First press picks the source (needs 10 EU), second press moves 10 EU to the target.
        const e=q.energy; if(!Number.isInteger(n)||n<0||n>3) return;
        if(e.src<0){ if(e.cur[n]>=10){e.src=n;this.notify('beat');} else this.notify('wrong'); return; }
        if(n!==e.src){ e.cur[e.src]-=10; e.cur[n]+=10; e.moves++; }
        e.src=-1;
        if(e.cur.every((c,i)=>c===e.target[i])) this.success(); else this.notify('turn');
      } else if(q.kind==='wave') {
        // n = slider*2 + (1 up, 0 down); sliders: amplitude, frequency, phase (0-4). Win when all three match.
        const w=q.wave, s=Math.floor(n/2); if(!Number.isInteger(n)||s<0||s>2) return;
        w.sel=s; const previous=w.cur[s];w.cur[s]=Math.max(0,Math.min(4,w.cur[s]+(n%2?1:-1)));
        if(w.cur[s]===previous){this.notify('wrong');return;}
        if(w.cur.every((c,i)=>c===w.target[i])) this.success(); else this.notify('turn');
      } else if(q.kind==='maze') {
        // n: 0 up, 1 right, 2 down, 3 left. Damaged cells block the signal.
        const step=[[0,-1],[1,0],[0,1],[-1,0]][n]; if(!step) return;
        const m=q.maze, x=m.pos%m.size+step[0], y=Math.floor(m.pos/m.size)+step[1];
        if(x<0||y<0||x>=m.size||y>=m.size||m.walls[y*m.size+x]){this.penalty('bump');return;}
        m.pos=y*m.size+x; m.moves++;
        if(m.pos===m.exit) this.success(); else this.notify('step');
      } else if(q.elapsed>=q.sequence.length*.72+.3 && Number.isInteger(n) && n>=0 && n<4) {
        if (n!==q.sequence[q.hits]) return this.fail();
        q.hits++; if(q.hits===q.sequence.length) this.success(); else this.notify('beat');
      }
    }
    // Net doors: entering starts a 15 s event during normal play (no puzzle).
    // Red: world tints red, hearts drop to 1 for the event (restored after), 25% faster, 3x Khrome.
    // Blue: 15% faster, 1.5x Khrome, hearts unchanged.
    // Tutorial run: no damage, no Khrome, no doors, boosts or random patients; the patient comes when asked for.
    startTutorial() {
      const sid=stages[this.stageIndex].id;if(this.profile.stageRuns?.[sid])this.profile.stageRuns[sid]--; // the tutorial is not a district run
      this.tutorial=true;this.nextPatientAt=Infinity;this.nextBlueMark=this.nextRedMark=this.nextBoostAt=Infinity;
      const c=this.course;c.manual=true;c.platforms=[];c.hazards=[];c.pickups=[];c.shots=[];
    }
    // Tutorial content: only the one thing each step teaches, placed just off the right edge.
    tutorialSpawn(step) {
      const c=this.course,x=W+60;
      const hz=(type,o)=>c.hazards.push(Object.assign({type,x,y:FLOOR-30,w:33,h:30,hit:false,mode:'',clock:0,aimY:FLOOR-24,phase:0},o));
      const deck=(dx,y,w,high)=>c.platforms.push({x:x+dx,y,w,high,restY:y,phase:0});
      if(step==='jump')hz('cable',{});
      else if(step==='doubleJump')deck(0,FLOOR-170,240,true);
      else if(step==='slide')hz('gate',{x:x+40,y:FLOOR-64,w:46,h:34});
      else if(step==='pound')deck(0,FLOOR-110,320,true);
      else if(step==='streetDrop'){deck(0,FLOOR-85,360,false);deck(0,FLOOR-175,360,true);}
      else if(step==='dash')hz('cable',{x:x+60});
      for(let k=0;k<3;k++)c.addCoin(x+40+k*40,FLOOR-29);
    }
    tutorialPatient() { if(!this.patient)this.nextPatientAt=this.course.scroll; }
    // Spawn intro: the world is frozen while the helicarrier flies in from the left, descends, and the runner hops out.
    // Heli positions are the top-centre of its hull, in world pixels (hull is about 72 px tall at the in-game scale).
    beginIntro() { this.state='intro';this.spawnX=this.player.x;this.intro={t:0,visible:false,heli:null};this.introStep(0); }
    introStep(dt) {
      const I=this.intro,t=(I.t+=dt),px=this.spawnX,p=this.player,ease=k=>1-Math.pow(1-k,3),smooth=k=>k*k*(3-2*k);
      const high=FLOOR-230,low=FLOOR-150,hx=px+24;
      // Body stays steady; only its position changes. vx drives the speed lines and flame lean, thrust the flame size.
      if(t<.9){const k=t/.9;I.heli={x:-260+(hx+260)*ease(k),y:high,vx:(hx+260)*3*Math.pow(1-k,2)/.9,thrust:.55};}
      else if(t<1.4)I.heli={x:hx,y:high+(low-high)*smooth((t-.9)/.5),vx:0,thrust:1};
      else I.heli={x:hx,y:low,vx:0,thrust:.85,dust:true};
      if(t>=1.5){const k=Math.min(1,(t-1.5)/.45);I.visible=true;p.x=hx+(px-hx)*k;p.y=(low+66)+(FLOOR-(low+66))*k-Math.sin(k*Math.PI)*34;p.grounded=k>=1;}
      if(t>=1.95){p.x=px;p.y=FLOOR;p.grounded=true;p.vy=0;this.state='running';this.heliLeave={t:0,x0:hx,y0:low,heli:{x:hx,y:low,vx:0,thrust:.85,dust:true}};this.intro=null;this.notify('spawned');}
    }
    // Free space around doors (large invisible buffer), patients and boosts, in screen x.
    clearZones() {
      const z=[];if(this.door)z.push([this.door.x-DOOR_BUFFER,this.door.x+DOOR_BUFFER]);
      if(this.patient&&!this.patient.platform)z.push([this.patient.x-90,this.patient.x+90]);
      for(const b of this.course.pickups)if(b.kind==='boost'&&!b.taken)z.push([b.x-80,b.x+80]);
      return z;
    }
    doorGap(kind) { return kind==='red' ? 850+this.random()*300 : 500+this.random()*200; }
    get newBest() { return !this.tutorial && Math.floor(this.distance)>this.startBest && this.distance>=1; }
    // Power-ups (boost now, any future ones) never spawn during a red or blue net trial.
    // Time damage (1 s of treatment time) applies only to Neural Maze wall bumps and Pulse Match missed beats.
    penalty(key) { if(this.puzzle)this.puzzle.left=Math.max(0,this.puzzle.left-1); this.notify(key); }
    // No boost while a net door is on screen or its timed event is running.
    get powerupsAllowed() { return !this.netRun && !this.door; }
    clearBoosts() { this.course.pickups=this.course.pickups.filter(p=>p.kind!=='boost'); }
    updateDoor(travel) {
      const door=this.door;
      if(!door)return;
      door.x-=travel;
      if(!door.slowed && this.nearDoor){
        door.slowed=true;
        this.slowmo=DOOR_SLOW_SECONDS;
        this.doorPrompt={missLeft:0};
        this.notify('doorSlow');
      }else if(this.doorPrompt && !this.nearDoor){
        door.missed=true;
        this.slowmo=0;
        this.doorPrompt.missLeft=.4;
        this.state='doorMiss';
      }else if(door.x<-45){
        this.door=null;
      }
    }
    startNetRun(kind) {
      const red=kind==='red';this.doorPrompt=null;
      this.course.pickups=this.course.pickups.filter(p=>p.kind==='coin');
      this.netRun={kind:red?'red':'blue', left:NET_TRIAL_SECONDS, speed:red?1.5:1.25, khrome:red?3:1.5, savedLives:red?this.lives:null};
      if(red)this.lives=1;
      this.door=null;this.slowmo=0;this.notify('netRun');this.notify('save');
    }
    endNetRun() {
      const n=this.netRun;if(!n)return;
      if(n.savedLives!==null&&this.state!=='lost')this.lives=Math.min(5,n.savedLives+Math.max(0,this.lives-1));
      this.netRun=null;this.notify('netRunEnd');
    }
    award(n) {
      if(this.tutorial)return 0;
      if(this.netRun){const v=n*this.netRun.khrome+this.netCarry;n=Math.floor(v);this.netCarry=v-n;}
      this.credits+=n; this.profile.wallet+=n; this.profile.earned+=n; return n;
    }
    success() {
      const q=this.puzzle;
      this.state='running'; this.puzzle=null; this.lastPuzzle=q;
      if(q.vault) { this.award(35); this.notify('vaultClear'); }
      else {
        this.lastReward=this.award((this.patient.heavy?15:5)+(this.patient.platform?5:0));
        this.heals++; this.profile.rescued++;
        this.protection=Math.max(this.protection||0,1); // 1 s of invincibility after a save
        const pt=this.patient;this.recovered={person:pt.person||0,x:pt.x,y:pt.y,platform:pt.platform,offset:pt.offset,elapsed:.6};
        this.patient=null;
        // A critical save heals 1 heart only below full health (3); light saves keep their random chance.
        const extra=pt.heavy ? this.lives<3 : (this.lives<5 && this.random()<this.stats.drop);
        if(extra) this.lives++;
        this.notify(extra?'lifeUp':'healed');

      }
      this.notify('save');
    }
    fail() {
      const vault=this.puzzle.vault;
      this.puzzle=null; this.state='running';
      if (!vault) {
        this.patient.time*=.70;
        this.patient.retry=1.6;
        if(this.patient.time<=0) return this.expire();
      }
      this.notify(vault?'vaultLost':'retry');
    }
    expire() { this.puzzle=null;this.state='running';this.patientDies(); }
    // Any patient not saved dies where they are: skull effect there, and the runner loses 1 life.
    patientDies() {
      const pt=this.patient;if(!pt)return;
      this.deadPatient={x:Math.max(30,pt.x),y:pt.y,person:pt.person||0,elapsed:0};
      this.patient=null;this.loseLife('patientLost');
    }
    pause() {
      if(!['running','puzzle','doorMiss'].includes(this.state)) return;
      this.beforePause=this.state; this.state='paused'; this.notify('save');
    }
    resume() { if(this.state==='paused') this.state=this.beforePause; }
    // Speed ramp (HUD km/h): 65 km/h at the start, 85 km/h at 2 minutes, logarithmic: 65 + A*ln(1 + t/20).
    // Keeps rising slowly until 10 minutes of running (about 100 km/h), then holds. Same for every district.
    paceAt(t) {
      const tau=20, A=20/Math.log(1+120/tau), T=600;
      const kmh=65+A*Math.log(1+Math.min(Math.max(t,0),T)/tau);
      return kmh/3.6/METRES_PER_PIXEL;
    }
    abandon() {
      if(!['running','puzzle','paused'].includes(this.state)) return;
      this.lives=0;this.puzzle=null;this.state='lost';this.notify('save');this.notify('lost');
    }
    // Flatlined: the street keeps scrolling behind the death screen; the runner's body is left behind.
    drift(elapsed) {
      if(this.state!=='lost')return;
      const dt=Math.min(Math.max(0,elapsed),.05),p=this.player;
      if(!this.death){this.death={x:p.x,x0:p.x,y:p.support?.y??FLOOR,air:Math.max(0,(p.support?.y??FLOOR)-p.y),elapsed:0,pace:Math.max(this.velocity,this.cruise)};
        this.boost=0;this.dashTime=0;this.sliding=0;this.slowmo=0;this.netRun=null;this.puzzle=null;}
      const d=this.death;d.elapsed+=dt;
      d.pace+=(this.cruise*.4-d.pace)*Math.min(1,dt*1.5);
      const travel=d.pace*dt;this.course.move(travel,dt);
      if(d.elapsed>.45)d.x-=travel;
      for(const o of [this.patient,this.recovered,this.deadPatient,this.door])if(o&&!o.platform)o.x-=travel;
      if(this.deadPatient){this.deadPatient.elapsed+=dt;if(this.deadPatient.elapsed>1.4)this.deadPatient=null;}
    }
    update(elapsed, jumpHeld=false) {
      elapsed = Math.max(0, elapsed);
      if(this.state==='doorMiss'){
        this.doorPrompt.missLeft=Math.max(0,this.doorPrompt.missLeft-elapsed);
        if(this.doorPrompt.missLeft===0){
          this.doorPrompt=null;
          this.state='running';
        }
        return;
      }
      if (!['running','puzzle','intro','warp','bomb'].includes(this.state)) return;
      this.elapsed+=elapsed;
      const realDt = Math.min(elapsed, .05);
      let dt = realDt;
      if(this.slowmo>0 && this.state==='running'){this.slowmo=Math.max(0,this.slowmo-elapsed);dt*=.35;}
      // One timer per treatment: the patient's countdown pauses while their puzzle (treatment time) runs.
      if(this.patient && this.state==='running'){
        this.patient.time-=elapsed;
        if(this.patient.time<=0){this.expire();return;}
      }
      if(this.state==='intro'){this.introStep(realDt);return;}
      if(this.state==='warp'){this.warpStep(realDt);return;}
      if(this.state==='bomb'){this.bombStep(realDt);this.stepDebris(realDt,0);return;}
      if(this.heliLeave&&this.state==='running'){const L=this.heliLeave,t=(L.t+=realDt);L.heli={x:L.x0+140*t+1100*t*t,y:L.y0-150*t-60*t*t,vx:140+2200*t,thrust:1,dust:t<.25};if(t>1.2)this.heliLeave=null;}
      if(this.state==='puzzle'||this.state==='running')this.playClock=(this.playClock||0)+realDt;
      if(this.state==='puzzle') {
        this.puzzle.elapsed+=elapsed; this.puzzle.left-=elapsed;
        if(this.puzzle.left<=0) this.fail();
        return;
      }
      if(this.state!=='running') return;
      const p=this.player;
      this.cooldown=Math.max(0,this.cooldown-realDt);this.abilityCooldown=Math.max(0,(this.abilityCooldown||0)-realDt);
      const overclock=this.timeSlow>0;
      this.timeSlow=Math.max(0,this.timeSlow-realDt);this.guard=Math.max(0,(this.guard||0)-realDt);this.parry=Math.max(0,(this.parry||0)-realDt);
      this.course.hold=Math.max(0,(this.course.hold||0)-realDt);if(this.netRun){this.netRun.left-=realDt;if(this.netRun.left<=0)this.endNetRun();}this.hurtFlash=Math.max(0,this.hurtFlash-realDt);this.heartBreak=Math.max(0,this.heartBreak-realDt); this.dashTime=Math.max(0,this.dashTime-dt);
      this.stun=Math.max(0,this.stun-dt);
      this.time+=dt;
      this.boost=Math.max(0,this.boost-dt);
      // While boosted: extra coins in one street-level line; skip any spot that already has a coin nearby (never stacked).
      if(this.boost>0){this.boostCoinClock-=dt;if(this.boostCoinClock<=0){this.boostCoinClock=.12;this.course.addBonusCoin(W+20);}}
      // One boost every 15-20 s of running, on the street ahead; skipped while boosted or if one is already waiting.
      if(this.time>=this.nextBoostAt){const bx=W+40,spot=!this.course.hazards.some(h=>h.x<bx+60&&h.x+h.w>bx-60)&&!(this.patient&&Math.abs(this.patient.x-bx)<90);
        const can=this.powerupsAllowed&&this.boost<=0&&!this.course.pickups.some(b=>b.kind==='boost'&&!b.taken);
        if(!can)this.nextBoostAt=this.time+15+this.random()*5;
        else if(spot){this.course.pickups.push({kind:'boost',x:bx,y:FLOOR-33});this.nextBoostAt=this.time+15+this.random()*5;}
        // allowed but the spot is blocked: try again next frame
      }
      this.protection=Math.max(0,this.protection-dt);
      this.fallThrough=Math.max(0,this.fallThrough-dt);
      this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);
      const pace=stages[this.stageIndex].pace;
      const target=this.ramp?this.paceAt(this.time):pace; // speed ramps up over the run; D dashes
      this.cruise+=clamp(target-this.cruise,-320*dt,320*dt);
      this.velocity=this.boost>0?2*this.cruise:this.dashTime>0?Math.max(520,this.cruise):this.stun>0?this.cruise*.5:this.cruise;
      if(this.netRun)this.velocity*=this.netRun.speed;
      if(this.sliding>0){this.sliding+=dt;if(this.sliding>=3||!p.grounded)this.endSlide();else this.velocity*=1-.55*Math.min(1,this.sliding/1.2);}
      // Overclock slows independent motion. The road still passes at the runner's actual pace.
      const wdt=overclock?dt*.35:dt;
      const ride=p.grounded&&p.support?.rail?this.course.railTravel(p.support,this.course.clock,wdt):0;
      const travel=Math.min(this.velocity*dt+ride,(this.finish-this.distance)/METRES_PER_PIXEL);
      this.stride+=travel;
      // Leg cadence: a quick base rhythm plus a speed-linked part, so feet look fast even at low speed (rad/s, capped).
      this.legPhase+=dt*Math.min(70,18+.06*this.velocity);
      const supportY=p.support?.y;
      this.course.zones=this.clearZones();
      this.course.move(travel,wdt,overclock);this.stepDebris(realDt,travel);
      if(overclock){
        this.overclockCoinGap-=travel;
        if(this.overclockCoinGap<=0){
          this.course.addBonusCoin(p.x+180+this.overclockCoinGap);
          this.overclockCoinGap+=52;
        }
      }
      this.updateSlideAnim(travel,dt);
      if(p.grounded && p.support && !p.support.off){
        p.y+=p.support.y-supportY;
      }
      const oldY=p.y, wasGrounded=p.grounded;
      const gravity=p.vy<0&&!jumpHeld?1720:990;
      p.vy=Math.min(this.pounding?900:650,p.vy+gravity*dt);
      p.y+=p.vy*dt;
      p.support=null;p.grounded=false;
      if(p.vy>=0 && this.fallThrough<=0 && !this.toFloor) {
        for(const platform of this.course.platforms){
          if(!platform.off && p.x+8>=platform.x && p.x-8<=platform.x+platform.w && oldY<=platform.y+.2 && p.y>=platform.y){
            p.y=platform.y;p.support=platform;p.grounded=true;
            if(platform.fragile&&platform.fuse===null){platform.fuse=.68;this.notify('fragile');}
          }
        }
      }
      if(p.y>=FLOOR){p.y=FLOOR;p.grounded=true;this.toFloor=false;}
      if(p.grounded){
        if(oldY<p.y-1 && p.vy>130){
          this.course.spark(p.x,p.y,'#d6d6da',6);
          if(!wasGrounded && !this.pounding)this.notify('land');
        }
        if(this.pounding){this.pounding=false;this.course.spark(p.x,p.y,'#a5b9ff',14);this.notify('poundLand');}
        if(this.downHeld&&!this.slideLock&&this.sliding===0)this.startSlide();
        p.vy=0;this.airJump=true;this.grace=.09;if(this.jumpBuffer>0)this.launch();
      } else this.grace=Math.max(0,this.grace-dt);
      for(const item of this.course.pickups){
        if(!item.taken && Math.hypot(item.x-p.x,item.y-(p.y-25))<34){
          item.taken=true;
          if(item.kind==='coin'){
            this.award(1);this.coins++;this.course.spark(item.x,item.y,'#ffda83',6);this.notify('coin');
          } else {
            this.boost=this.stats.boost;this.velocity=2*this.cruise;this.stun=0;
            this.course.spark(item.x,item.y,'#73ffef',24);this.notify('boost');
          }
        }
      }
      this.distance=Math.min(this.finish,this.course.scroll*METRES_PER_PIXEL);
      this.profile.best=Math.max(this.profile.best,Math.floor(this.distance));
      const patient=this.patient;
      if(patient){
        patient.retry=Math.max(0,patient.retry-dt);
        patient.x=patient.platform?patient.platform.x+patient.offset:patient.x-travel;
        if(patient.platform)patient.y=patient.platform.y;
      }
      this.updateDoor(travel);
      if(this.state==='doorMiss')return;
      if(patient){
        if(!patient.attempted && this.nearPatient && !this.nearDoor){this.interact();return;}
        if(patient.x<40){this.patientDies();return;}
      }
      // A saved patient looks up, rises and waves as the run carries on past them.
      if(this.deadPatient){const d=this.deadPatient;d.elapsed+=realDt;if(d.elapsed>1.4)this.deadPatient=null;}
      if(this.recovered){const s=this.recovered;s.elapsed+=dt;s.x=s.platform?s.platform.x+s.offset:s.x-travel;if(s.platform)s.y=s.platform.y;if(s.x<-85||s.elapsed>8)this.recovered=null;}
      this.dispatchPatient();
      // Net doors: spawned just off screen so the runner reaches the door at its mark. One door at a time and none
      // during an event: a due door waits for the slot. Red goes first if both are due; the other type then waits 200 m.
      // ...and none during a x2 boost: a door that comes due waits until the boost ends.
      if(!this.door&&!this.netRun&&this.boost<=0){
        const reach=this.distance+(W+60-this.player.x)*METRES_PER_PIXEL;
        const kind=reach>=this.nextRedMark?'red':reach>=this.nextBlueMark?'blue':null;
        const dx=W+60,patientNear=this.patient&&Math.abs(this.patient.x-dx)<DOOR_BUFFER+60;
        if(kind&&!patientNear){const mark=kind==='red'?this.nextRedMark:this.nextBlueMark;
          this.door={x:dx,kind,mark};this.clearBoosts();
          this.course.hazards=this.course.hazards.filter(h=>!(h.x+h.w>dx-DOOR_BUFFER&&h.x<dx+DOOR_BUFFER));
          if(kind==='red'){this.nextRedMark=mark+this.doorGap('red');this.nextBlueMark=Math.max(this.nextBlueMark,reach+200);}
          else{this.nextBlueMark=mark+this.doorGap('blue');this.nextRedMark=Math.max(this.nextRedMark,reach+200);}}
      }
      this.course.threats(this,wdt,false);

    }
  }
  return { NET_TRIAL_SECONDS,DOOR_SLOW_SECONDS,PRICES,owns,buy,ABILITIES,UNLOCK_RUNS,abilityUnlocked,equipAbility,stages,KEY,W,H,FLOOR,CHARACTERS,SKINS,UPGRADES,freshProfile,sanitize,load,save,stats,METRES_PER_PIXEL,veinBoard,mazeBoard,bloodBoard,energyBoard,waveBoard,traceVein,setLevel,selectCharacter,equipSkin,equipFor,seeded,circleRect,Run,rotate,energized,connected,circuit };
});
