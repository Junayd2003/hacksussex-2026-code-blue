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
    { id: 'rian', name: 'Rian', ko: '리안', color: '#ffc66b', portrait: [1048, 76, 147, 154], sprite: [44, 483, 120, 134] },
    { id: 'kai', name: 'Kai', ko: '카이', color: '#66dfff', portrait: [1216, 76, 139, 154], sprite: [207, 485, 119, 132] },
    { id: 'el', name: 'El', ko: '엘', color: '#ee91e8', portrait: [1372, 76, 138, 154], sprite: [363, 488, 119, 129] },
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
  function freshProfile() {
    return { version: 1, wallet: 0, earned: 0, best: 0, runs: 0, hacks: 0,
      selected: 'rian', equipped: {}, stage: 0,
      upgrades: { shield: 0, magnet: 0, thruster: 0, decoder: 0 }, muted: true, reduced: false, lang: 'ko', rescued: 0, clears: 0 };
  }
  function sanitize(data) {
    const p = freshProfile();
    if (!data || data.version !== 1) return p;
    for (const key of ['wallet', 'earned', 'best', 'runs', 'hacks', 'rescued', 'clears']) p[key] = int(data[key]);
    if (CHARACTERS.some(c => c.id === data.selected)) p.selected = data.selected;
    for (const c of CHARACTERS) {
      const id = data.equipped?.[c.id];
      if (SKINS.some(s => s.id === id)) p.equipped[c.id] = id;
    }
    for (const u of UPGRADES) p.upgrades[u.id] = int(data.upgrades?.[u.id], u.max);
    p.stage = int(data.stage ?? data.unlocked, stages.length - 1);
    p.lang = data.lang === 'en' ? 'en' : 'ko';
    p.muted = data.muted !== false;
    p.reduced = data.reduced === true;
    return p;
  }
  function load(storage) {
    try {
      const raw = storage.getItem(KEY);
      if (!raw) return { profile: freshProfile(), warning: '' };
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1) throw new Error('Unsupported save');
      return { profile: sanitize(parsed), warning: '' };
    } catch (_) { return { profile: freshProfile(), warning: '저장 기록을 읽지 못했습니다. 이번 세션은 새 기록으로 시작합니다.' }; }
  }
  function save(storage, profile) {
    try { storage.setItem(KEY, JSON.stringify(profile)); return true; } catch (_) { return false; }
  }
  function stats(profile) {
    const u = profile.upgrades;
    return { drop: .12 + u.shield * .07, window: .14 + u.magnet * .025, boost: 4.5 + u.thruster * .55, extraTime: u.decoder * 1.5 };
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
    if (!SKINS.some(s => s.id === id)) return false;
    profile.equipped[profile.selected] = id;
    return true;
  }
  function seeded(seed) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
  function circleRect(x, y, radius, rect) {
    return Math.hypot(x - clamp(x, rect.x, rect.x + rect.w), y - clamp(y, rect.y, rect.y + rect.h)) < radius;
  }
  // Pipe ports, clockwise from north. Source enters tile 0 from the left.
  const N = 1, E = 2, S = 4, WEST = 8;
  const routes = [
    [0, 1, 4, 3, 6, 7, 8], [0, 3, 4, 1, 2, 5, 8],
    [0, 1, 2, 5, 4, 7, 8], [0, 3, 6, 7, 4, 5, 8]
  ];
  function rotate(mask) { return ((mask << 1) & 15) | (mask >> 3); }
  function energized(tiles) {
    const seen = new Set();
    if (!(tiles[0] & WEST)) return seen;
    const queue = [0];
    while (queue.length) {
      const i = queue.pop();
      if (seen.has(i)) continue;
      seen.add(i);
      for (const [port, opposite, j, valid] of [[N,S,i-3,i>=3],[E,WEST,i+1,i%3<2],[S,N,i+3,i<6],[WEST,E,i-1,i%3>0]]) {
        if (valid && (tiles[i] & port) && (tiles[j] & opposite)) queue.push(j);
      }
    }
    return seen;
  }
  function connected(tiles) { return energized(tiles).has(8) && Boolean(tiles[8] & E); }
  function circuit(random) {
    const route = routes[Math.floor(random() * routes.length)];
    const tiles = Array.from({length:9}, () => random() < .5 ? E|WEST : N|E);
    const port = delta => ({1:E, '-1':WEST, 3:S, '-3':N})[delta];
    route.forEach((i,k) => {
      tiles[i] = (k ? port(route[k-1]-i) : WEST) | (k+1 < route.length ? port(route[k+1]-i) : E);
    });
    // Two distinct breaks, each one clockwise turn away from the original route.
    const first = Math.floor(random() * route.length);
    const second = (first + 1 + Math.floor(random() * (route.length - 1))) % route.length;
    for (const i of [route[first], route[second]]) tiles[i] = rotate(rotate(rotate(tiles[i])));
    if (connected(tiles)) tiles[0] = rotate(tiles[0]);
    return tiles;
  }
  // Split a continuous 5×5 route into disjoint vessels, then rotate or mirror the board.
  function veinBoard(random) {
    const walk=[0,1,2,3,4,9,14,19,24,23,22,21,20,15,10,5,6,7,8,13,18,17,16,11,12];
    const turns=Math.floor(random()*4), mirror=random()<.5;
    const layout=walk.map(cell=>{
      let x=cell%5,y=Math.floor(cell/5);
      if(mirror)x=4-x;
      for(let i=0;i<turns;i++)[x,y]=[4-y,x];
      return y*5+x;
    });
    const pairs=[layout.slice(0,7),layout.slice(7,16),layout.slice(16)].map(path=>[path[0],path.at(-1)]);
    return {pairs,paths:[[],[],[]],active:-1};
  }
  function traceVein(board,cell,dragging=false) {
    if(!Number.isInteger(cell)||cell<0||cell>24)return false;
    const end=board.pairs.findIndex(pair=>pair.includes(cell));
    const active=board.active, path=board.paths[active];
    if(path && path.at(-1)===cell)return false;
    if(end!==-1 && (end!==active || !path?.length)){
      if(!dragging){board.paths[end]=[cell];board.active=end;}
      return false;
    }
    if(!path?.length)return false;
    const previous=path.at(-1);
    if(Math.abs(cell%5-previous%5)+Math.abs(Math.floor(cell/5)-Math.floor(previous/5))!==1)return false;
    if(board.paths.some((v,i)=>i!==active && v.includes(cell)))return false;
    const seen=path.indexOf(cell);
    if(seen>=0)path.splice(seen+1);
    else path.push(cell);
    if(end===active && cell!==path[0])board.active=-1;
    return board.paths.reduce((sum,p)=>sum+p.length,0)===25 &&
      board.paths.every((p,i)=>p.length>1 && board.pairs[i].includes(p.at(-1)));
  }
  const CARE_RANGE = 48;
  class Run {
    constructor(profile, random = Math.random, notify = () => {}, startStage = profile.stage) {
      this.profile = profile;
      this.random = random;
      this.notify = notify;
      this.stats = stats(profile);
      this.state = 'running';
      this.stageIndex = int(startStage, stages.length - 1);
      this.course = new Course(this.stageIndex);
      this.player = {x:180,y:FLOOR,vy:0,grounded:true,support:null};
      this.sight = 485;
      this.time = 0;
      this.elapsed = 0;
      this.finish = stages[this.stageIndex].length;
      this.cruise = stages[this.stageIndex].pace;
      this.airJump = true;
      this.sprinting = false;
      this.boost = 0;
      this.grace = .09;
      this.jumpBuffer = 0;
      this.fallThrough = 0;
      this.protection = 0;
      this.coins = 0;
      this.moveAxis=0;this.velocity=this.cruise;this.facing=1;this.stride=0;
      this.dashTime = 0;
      this.cooldown = 0;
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
      this.notify('save');
    }
    get district() { return this.stageIndex; }
    get nearPatient() {
      return this.patient && Math.abs(this.patient.x-this.player.x)<CARE_RANGE && Math.abs(this.player.y-this.patient.y)<53;
    }
    get nearDoor() { return this.door && Math.abs(this.door.x-this.player.x)<CARE_RANGE && this.player.y>FLOOR-80; }
    move(axis, sprint = false) {
      this.moveAxis = clamp(axis, -1, 1);
      this.sprinting = sprint;
    }
    jump() {
      if(this.state!=='running'||this.stun>0)return;
      this.jumpBuffer=.12;
      if(this.grace>0)this.launch();
      else if(this.airJump){this.airJump=false;this.launch();this.player.vy=-445;this.course.spark(this.player.x,this.player.y,'#c1eeff',8);}
    }
    launch() {
      this.player.vy=-510;this.player.grounded=false;this.player.support=null;
      this.grace=0;this.jumpBuffer=0;
      this.notify('jump');
    }
    drop() {
      if(this.state!=='running'||!this.player.support)return;
      this.fallThrough=.23;this.grace=0;this.jumpBuffer=0;
      this.player.y+=3;this.player.vy=90;this.player.grounded=false;this.player.support=null;
    }
    touches(rect) {return circleRect(this.player.x,this.player.y-19,14,rect);}
    impact(projectile=false) {
      if(this.protection>0||this.boost>0||this.state!=='running')return;
      this.stun=.36;this.protection=1.5;
      this.course.spark(this.player.x,this.player.y-20,'#ffb985');
      if(this.patient)this.patient.time=Math.max(.01,this.patient.time-1.5);
      if(projectile){
        this.lives=Math.max(0,this.lives-1);
        if(this.lives===0){this.state='lost';this.notify('lost');}
        else this.notify('shotHit');
        this.notify('save');
      }else this.notify('stagger');
    }
    incident(x) {
      if(this.patient || this.distance<250 || this.random()>=.20 || this.nextPatientAt-this.course.scroll<1700) return;
      this.spawnPatient(Math.max(this.player.x+100,x),false);
      this.notify('incident');
    }
    dash() {
      if (this.state!=='running' || this.cooldown>0 || this.stun>0) return;
      this.dashTime=.36; this.cooldown=2.1;
      this.notify('dash');
    }
    spawnPatient(x, heavy, kind=heavy?'circuit':'pulse', platform=null) {
      this.calls++;
      this.patient={x, y:platform?.y??FLOOR, platform, offset:platform?x-platform.x:0,
        heavy, kind, time:heavy?20:30, attempted:false, retry:0};
    }
    dispatchPatient() {
      const ahead=this.nextPatientAt-this.course.scroll;
      if(this.patient || ahead>800 || this.distance>this.finish-100)return;
      const stage=stages[this.stageIndex], order=this.calls;
      const kind=order===0?stage.triage:['pulse','circuit','vein','sequence'][(order+this.stageIndex)%4];
      const heavy=kind==='vein'||(kind==='circuit'&&order%2===0);
      const platform=order%4===3?this.course.platforms.find(p=>!p.high&&p.x>this.player.x+200&&p.x<860):null;
      this.spawnPatient(platform?platform.x+platform.w*.5:Math.max(this.player.x+300,ahead),heavy,kind,platform);
      this.nextPatientAt=this.course.scroll+4200+(order%3)*280;
    }
    interact() {
      if(this.state!=='running')return false;
      const patient=this.patient;
      const care=patient && (this.nearPatient || patient.retry>0);
      const vault=!care && this.nearDoor;
      if(!vault&&!care)return false;
      if(care){patient.attempted=true;patient.retry=0;}
      const kind=vault?'sequence':patient.kind;
      const duration=(vault?30:kind==='vein'?25:kind==='circuit'?18:10)+this.stats.extraTime;
      this.puzzle = {kind, vault:Boolean(vault), duration, left:duration, elapsed:0, hits:0,
        tiles:kind==='circuit'?circuit(this.random):[], veins:kind==='vein'?veinBoard(this.random):null, lastBeat:-1, misses:0,
        period:60/(this.patient?.heavy?110:70),
        sequence:Array.from({length:vault?4:3},()=>Math.floor(this.random()*4))};
      if (vault) this.door=null;
      this.state='puzzle'; this.notify('puzzle'); return true;
    }
    pulsePhase() { return (this.puzzle.elapsed % this.puzzle.period)/this.puzzle.period; }
    input(n,dragging=false) {
      if (this.state!=='puzzle') return;
      const q=this.puzzle;
      if (q.kind==='pulse') {
        const beat=Math.floor(q.elapsed/q.period);
        if (q.lastBeat===beat) return;
        q.lastBeat=beat;
        if (Math.abs(this.pulsePhase()-.62)>this.stats.window) {q.hits=0;if(++q.misses>=2)this.fail();else this.notify('miss');return;}
        q.hits++; if(q.hits===3) this.success(); else this.notify('beat');
      } else if (q.kind==='circuit') {
        if (!Number.isInteger(n)||n<0||n>8) return;
        q.tiles[n]=rotate(q.tiles[n]);
        if (connected(q.tiles)) this.success(); else this.notify('turn');
      } else if(q.kind==='vein') {
        if(traceVein(q.veins,n,dragging))this.success();
      } else if(q.elapsed>=q.sequence.length*.72+.3 && Number.isInteger(n) && n>=0 && n<4) {
        if (n!==q.sequence[q.hits]) return this.fail();
        q.hits++; if(q.hits===q.sequence.length) this.success(); else this.notify('beat');
      }
    }
    award(n) {
      this.credits+=n; this.profile.wallet+=n; this.profile.earned+=n;
    }
    success() {
      const q=this.puzzle;
      this.state='running'; this.puzzle=null;
      if(q.vault) { this.award(35); this.notify('vaultClear'); }
      else {
        this.award((this.patient.heavy?15:5)+(this.patient.platform?5:0));
        this.heals++; this.profile.rescued++;
        this.patient=null;
        const extra=this.lives<5 && this.random()<this.stats.drop;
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
    expire() {
      const heavy=this.patient.heavy;
      this.patient=null;this.puzzle=null;this.state='running';
      if(heavy) this.lives--;
      if(this.lives<=0) { this.state='lost'; this.notify('lost'); }
      else this.notify(heavy?'criticalLost':'lightLost');
      this.notify('save');
    }
    pause() {
      if(!['running','puzzle'].includes(this.state)) return;
      this.beforePause=this.state; this.state='paused'; this.notify('save');
    }
    resume() { if(this.state==='paused') this.state=this.beforePause; }
    update(elapsed, jumpHeld=false) {
      if (this.state !== 'running' && this.state !== 'puzzle') return;
      elapsed = Math.max(0, elapsed);
      this.elapsed+=elapsed;
      const dt = Math.min(elapsed, .05);
      if(this.patient && !this.puzzle?.vault){
        this.patient.time-=elapsed;
        if(this.patient.time<=0){this.expire();return;}
      }
      if(this.state==='puzzle') {
        this.puzzle.elapsed+=elapsed; this.puzzle.left-=elapsed;
        if(this.puzzle.left<=0) this.fail();
        return;
      }
      if(this.state!=='running') return;
      const p=this.player;
      this.cooldown=Math.max(0,this.cooldown-dt); this.dashTime=Math.max(0,this.dashTime-dt);
      this.stun=Math.max(0,this.stun-dt);
      this.time+=dt;
      this.boost=Math.max(0,this.boost-dt);
      this.protection=Math.max(0,this.protection-dt);
      this.fallThrough=Math.max(0,this.fallThrough-dt);
      this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);
      const pace=stages[this.stageIndex].pace;
      const target=this.moveAxis<0?pace+(pace-120)*this.moveAxis:this.sprinting?400:pace+(400-pace)*this.moveAxis;
      this.cruise+=clamp(target-this.cruise,-320*dt,320*dt);
      this.velocity=this.boost>0?2*this.cruise:this.dashTime>0?Math.max(520,this.cruise):this.stun>0?this.cruise*.62:this.cruise;
      const ride=p.grounded&&p.support?.rail?this.course.railTravel(p.support,this.course.clock,dt):0;
      const travel=Math.min(this.velocity*dt+ride,(this.finish-this.distance)/METRES_PER_PIXEL);
      this.stride+=travel;
      const supportY=p.support?.y;
      this.course.move(travel,dt);
      if(p.grounded && p.support && !p.support.off){
        p.y+=p.support.y-supportY;
      }
      const oldY=p.y;
      const gravity=p.vy<0&&!jumpHeld?1720:990;
      p.vy=Math.min(650,p.vy+gravity*dt);
      p.y+=p.vy*dt;
      p.support=null;p.grounded=false;
      if(p.vy>=0 && this.fallThrough<=0) {
        for(const platform of this.course.platforms){
          if(!platform.off && p.x+8>=platform.x && p.x-8<=platform.x+platform.w && oldY<=platform.y+.2 && p.y>=platform.y){
            p.y=platform.y;p.support=platform;p.grounded=true;
            if(platform.fragile&&platform.fuse===null)platform.fuse=.68;
          }
        }
      }
      if(p.y>=FLOOR){p.y=FLOOR;p.grounded=true;}
      if(p.grounded){
        if(oldY<p.y-1 && p.vy>130)this.course.spark(p.x,p.y,'#d6d6da',6);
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
      if(this.distance>=this.finish-.001) {
        this.distance=this.finish;this.profile.clears++;this.state='won';
        this.notify('won');this.notify('save');return;
      }
      if(this.patient){
        const patient=this.patient;
        patient.retry=Math.max(0,patient.retry-dt);
        patient.x=patient.platform?patient.platform.x+patient.offset:patient.x-travel;
        if(patient.platform)patient.y=patient.platform.y;
        if(!patient.attempted && this.nearPatient){this.interact();return;}
        if(patient.x<-45 && !patient.heavy && patient.retry===0)this.patient=null;
      }
      this.dispatchPatient();
      if(this.door) { this.door.x-=travel; if(this.door.x<-45) this.door=null; }
      if(!this.door&&this.distance>=this.nextDoor){this.door={x:W-90};this.nextDoor=this.distance+900;}
      this.course.threats(this,dt,false);

    }
  }
  return { stages,KEY,W,H,FLOOR,CHARACTERS,SKINS,UPGRADES,freshProfile,sanitize,load,save,stats,METRES_PER_PIXEL,veinBoard,traceVein,setLevel,selectCharacter,equipSkin,seeded,circleRect,Run,rotate,energized,connected,circuit };
});
