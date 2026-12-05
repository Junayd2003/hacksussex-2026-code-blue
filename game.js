(() => {
  'use strict';
  const C=NeonCore, scene=BlueScene, $=id=>document.getElementById(id);
  let storage;
  try { storage=window.localStorage; } catch (_) {}
  const loaded=C.load(storage), profile=loaded.profile;
  const t=key=>BlueText[key][profile.lang==='en'?1:0];
  const character=()=>C.CHARACTERS.find(c=>c.id===profile.selected);
  const costume=()=>profile.equipped[profile.selected]||'base';
  const name=c=>profile.lang==='ko'?c.ko:c.name;
  const modal=$('dialog'), panel=$('panel');
  let veinHold=false, swallowSpace=false, openOutfit=null, run=null, page='', tab='crew', message='', messageTime=0, elapsed=0, previous=0;
  let storageIssue=loaded.warning?'readFail':'', audio=null, bassTick=0, bassStep=0;
  const held=new Set(), walking=new Set(), sprintButtons=new Set();
  let stick=0, selectedStage=profile.stage, chapterTime=0, leg=0;
  const localName=pair=>pair[profile.lang==='en'?1:0];
  let receipt=null;
  const wallet=playerWallet(storage,profile.wallet,balance=>{
    profile.wallet=balance;save();$('credits').textContent=balance.toLocaleString();
  });
  function recordKhrome(){
    if(receipt && run)wallet?.record(receipt,run.credits);
    save();$('credits').textContent=profile.wallet.toLocaleString();
  }
  function stopInput(){veinHold=false;held.clear();walking.clear();sprintButtons.clear();stick=0;run?.move(0);run?.down(false);}
  function routeCards(){
    const routes=$('routeTabs');
    routes.replaceChildren(...C.stages.map((stage,i)=>{
      const b=document.createElement('button');b.dataset.act='route';b.dataset.id=String(i);
      b.setAttribute('aria-pressed',String(i===selectedStage));
      b.style.setProperty('--band',i*100/3+'%');b.style.setProperty('--accent',stage.accent);
      const small=document.createElement('small');small.textContent=String(i+1).padStart(2,'0')+' / '+localName(stage.city);
      const strong=document.createElement('strong');strong.textContent=localName(stage.title);
      const mark=document.createElement('i');mark.textContent=i===selectedStage?'●':'↗';
      b.append(small,strong,mark);return b;
    }));
    const stage=C.stages[selectedStage],num=String(selectedStage+1).padStart(2,'0');
    $('poster').style.setProperty('--band',selectedStage*100/3+'%');
    $('poster').style.setProperty('--focus',['77%','24%','66%','53%'][selectedStage]);
    $('location').textContent=localName(stage.title);$('stageNumber').textContent=num;
  }
  function chapter(){
    const stage=C.stages[run.stageIndex];
    $('chapterKicker').textContent=t('stage')+' 0'+(run.stageIndex+1)+' / 04  ·  '+localName(stage.city);
    $('chapterName').textContent=localName(leg===0?stage.title:stage.legs[leg]);
    $('chapter').hidden=true;
  }
  function save() { storageIssue=C.save(storage,profile)?'':'badSave'; }
  function beep(freq,length=.11,shape='triangle',volume=.045) {
    if(profile.muted||!audio||audio.state!=='running') return;
    const oscillator=audio.createOscillator(), gain=audio.createGain(), time=audio.currentTime;
    oscillator.type=shape; oscillator.frequency.value=freq;
    gain.gain.setValueAtTime(.001,time);gain.gain.exponentialRampToValueAtTime(volume,time+.012);
    gain.gain.exponentialRampToValueAtTime(.001,time+length);
    oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(time);oscillator.stop(time+length);
  }
  function unlockAudio(){
    if(profile.muted)return;
    try { audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{}); } catch (_) {}
  }
  const navLock=on=>document.querySelectorAll('nav [data-act="crew"],nav [data-act="gear"]').forEach(b=>{b.disabled=on;});
  let deathTimer=0;
  // Death sequence: dim, heart breaks, ECG flatlines across the screen, FLATLINED, then stats (top left) and boxed options (bottom).
  function showDeath(){
    const d=$('death');
    $('deathTitle').textContent=t('lost');
    const metrics=[[t('missionTime'),clock(run.elapsed)],[t('rescues'),run.heals],[t('earned'),run.credits+' K'],[t('distance'),Math.floor(run.distance)+' m']];
    $('deathStats').innerHTML=metrics.map(([k,v])=>'<span>'+k+'</span><b>'+v+'</b>').join('');
    $('deathReplay').textContent=t('again');$('deathBase').textContent=t('route');
    d.classList.remove('ready');d.classList.toggle('instant',!!profile.reduced);d.hidden=false;
    clearTimeout(deathTimer);deathTimer=setTimeout(()=>{d.classList.add('ready');$('deathReplay').focus({preventScroll:true});},profile.reduced?0:2300);
  }
  function hideDeath(){clearTimeout(deathTimer);$('death').hidden=true;}
  const button=(action,key,cls='secondary',other='')=>'<button class="'+cls+'" data-act="'+action+'" '+other+'>'+t(key)+'</button>';
  const heading=(key,section)=>'<p class="kicker">'+t(section)+'</p><h2 id="panelTitle">'+t(key)+'</h2>';
  function locale(){
    document.documentElement.lang=profile.lang;
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
    document.querySelectorAll('.lang').forEach(e=>{e.textContent=profile.lang==='ko'?'EN':'한국어';e.setAttribute('aria-label',t('lang'));});
    document.querySelector('.settings-gear')?.setAttribute('aria-label',t('settings'));
    $('close').setAttribute('aria-label',t('close'));$('pause').setAttribute('aria-label',t('pause'));
    $('world').setAttribute('aria-label',t('pitch'));
    routeCards();lobby(); if(page) render(); hud();if(run)chapter();
  }
  function lobby(){
    $('credits').textContent=profile.wallet.toLocaleString();
    const icon=$('boltLegend').getContext('2d');icon.clearRect(0,0,42,32);icon.drawImage(scene.boostIcon,0,0,42,32);
    $('channel').textContent=storageIssue?t(storageIssue):run?localName(C.stages[run.stageIndex].title):t('board');
    $('channel').classList.toggle('storage',Boolean(storageIssue));
    scene.portrait($('crewIcon'),character());$('crewIconName').textContent=name(character());
    const illustration=$('posterRunner').getContext('2d');
    illustration.clearRect(0,0,150,150);
    scene.model(illustration,scene.outfit(character(),C.SKINS.find(s=>s.id===costume())),75,148,145);
  }
  function open(pageName){
    stopInput();page=pageName;$('close').hidden=pageName==='puzzle'||pageName==='recovery';modal.classList.remove('bedside-care','critical');render();
    if(!modal.open)modal.showModal();
    const initial=panel.querySelector('[data-act="beat"],.pipe,.sig,.veins button,.primary,.tabs .active');
    initial?.focus({preventScroll:true});
  }
  function dismiss(){
    stopInput();page='';if(modal.open)modal.close();
  }
  function auxiliary(pageName){
    if(run)run.pause();
    open(pageName);
  }
  function close(){
    if(page==='intro'){resume();return;}
    if(page==='recovery'){clearRecovery();resume();return;}
    if(page==='puzzle'){ pause();return; }
    if(page==='result'){ home();return; }
    if(page==='paused'){ resume();return; }
    if(run?.state==='paused'){open('paused');return;}
    if(run?.state==='won'){open('result');return;}
    if(run?.state==='lost'){dismiss();return;}
    dismiss();
  }
  function start(){
    hideDeath();dismiss();receipt=wallet?crypto.randomUUID():null;previous=performance.now();unlockAudio();message='';messageTime=0;run=new C.Run(profile,Math.random,event,selectedStage);leg=0;chapterTime=2.0;chapter();$('routes').hidden=true;toast('launchHint');
    $('poster').hidden=true;$('play').hidden=false;resize();document.activeElement?.blur?.();navLock(true);
    hud();lobby();beep(330);$('pause').focus({preventScroll:true});
  }
  function home(){
    if(run)save();
    hideDeath();dismiss();run=null;selectedStage=profile.stage;$('routes').hidden=false;routeCards();$('poster').hidden=false;$('play').hidden=true;navLock(false);
    lobby();$('start').focus({preventScroll:true});
  }
  function pause(){
    if(!run||!['running','puzzle'].includes(run.state))return;
    run.pause();open('paused');
  }
  function resume(){
    if(!run||run.state!=='paused')return;
    previous=performance.now();run.resume();if(run.state==='puzzle')open('puzzle');else dismiss();hud();
  }
  function toast(key){message=key;messageTime=2.1;}
  function event(key){
    switch(key){
      case 'save': save();lobby();return;
      case 'puzzle':openPuzzle();beep(460);return;
      case 'won':case 'lost':navLock(false);if(key==='lost')showDeath();else open('result');beep(key==='won'?780:120,.27);return;
      case 'healed':case 'lifeUp':case 'vaultClear':
        recordKhrome();if(key==='vaultClear'){dismiss();toast(key);}else showRecovery(key==='lifeUp');beep(key==='lifeUp'?960:740,.24);break;
      case 'vaultLost':case 'retry':case 'criticalLost':case 'lightLost':case 'patientLost':
        dismiss();toast(key);beep(155,.17);break;
      case 'incident':case 'stagger':case 'shotHit':toast(key);beep(100,.18);break;
      case 'beat':case 'turn':beep(key==='beat'?600:320);break;
      case 'step':beep(360,.04);break;
      case 'netRun':beep(520,.2,'sawtooth',.03);break;
      case 'netRunEnd':beep(300,.15);break;
      case 'bump':beep(110,.06,'square',.02);break;
      case 'coin':
        recordKhrome();
        if(!profile.reduced)$('runCoins').animate([{transform:'scale(1.3)',color:'#fff'},{transform:'scale(1)',color:'#ffe3a1'}],{duration:170});
        beep(1175,.065,'sine',.018);break;
      case 'miss':beep(175,.13);break;
      case 'boost':toast('boost');beep(310,.22,'sawtooth',.024);beep(880,.28,'triangle',.04);break;
      case 'warning':beep(440,.08,'square',.018);break;
      case 'shot':beep(94,.07,'sawtooth',.036);break;
      case 'jump':beep(245,.06,'sine',.025);break;
      case 'dash':beep(130,.1,'sawtooth');break;
    }
  }
  function shop(){
    let content='';
    const choice = (act, id, label, active) =>
      '<button class="shop-buy" data-act="'+act+'" data-id="'+id+'" aria-pressed="'+active+'">'+label+'</button>';
    if(tab==='crew')content=C.CHARACTERS.map(c=>{
      const active=c.id===profile.selected, worn=profile.equipped[c.id]||'base', open=openOutfit===c.id;
      const wheel=open?'<div class="outfit-wheel" aria-label="'+t('outfits')+'">'+C.SKINS.map(s=>'<button data-act="wear" data-id="'+c.id+':'+s.id+'" aria-pressed="'+(worn===s.id)+'"><canvas data-wear="'+c.id+':'+s.id+'" width="96" height="84"></canvas>'+t(s.id)+'</button>').join('')+'</div>':'';
      return '<article class="entry '+(active?'chosen':'')+'"><canvas data-face="'+c.id+'" width="146" height="154"></canvas><h3>'+name(c)+'</h3>'+choice('select',c.id,t(active?'selected':'select'),active)+'<button class="outfit-toggle" data-act="outfits" data-id="'+c.id+'" aria-expanded="'+open+'">'+t('outfits')+' · '+t(worn)+' '+(open?'▴':'▾')+'</button>'+wheel+'</article>';
    }).join('');
    if(tab==='gear')content=C.UPGRADES.map(u=>{
      const lv=profile.upgrades[u.id];
      const levels=Array.from({length:u.max+1},(_,n)=>'<button data-act="level" data-id="'+u.id+'" data-level="'+n+'" aria-pressed="'+(n===lv)+'" aria-label="'+t(u.id)+' · '+t('cap')+' '+n+'">'+n+'</button>').join('');
      return '<article class="entry"><span class="tag">'+t('cap')+' '+lv+' / '+u.max+'</span><h3>'+t(u.id)+'</h3><p>'+t(u.id+'Info')+'</p><div class="levels">'+levels+'</div></article>';
    }).join('');
    panel.innerHTML=heading(tab==='crew'?'roster':tab==='gear'?'gear':'outfits','standby')+'<div class="tabs">'+['crew','gear'].map(k=>button('tab',k,k===tab?'active':'','data-id="'+k+'"')).join('')+'</div><div class="grid">'+content+'</div>'+(tab==='gear'&&run?.state==='paused'?'<p>'+t('next')+'</p>':'');
    panel.querySelectorAll('[data-face]').forEach(can=>scene.portrait(can,C.CHARACTERS.find(c=>c.id===can.dataset.face)));
    panel.querySelectorAll('[data-wear]').forEach(can=>{
      const [cid,sid]=can.dataset.wear.split(':');
      scene.model(can.getContext('2d'),scene.outfit(C.CHARACTERS.find(c=>c.id===cid),C.SKINS.find(s=>s.id===sid)),48,82,78);
    });
    panel.querySelector('.outfit-wheel [aria-pressed="true"]')?.scrollIntoView({inline:'center',block:'nearest'});
    panel.querySelectorAll('[data-suit]').forEach(can=>{
      const s=C.SKINS.find(s=>s.id===can.dataset.suit);
      scene.model(can.getContext('2d'),scene.outfit(character(),s),75,124,117);
    });
  }
  const symbols=['◇','△','○','□'];
  function puzzle(){
    const q=run.puzzle;
    const title=q.vault?'vault':q.kind;
    const guide=q.vault?'vaultHelp':q.kind==='sequence'?'seqHelp':q.kind+'Help';
    let game;
    if(q.kind==='pulse')game='<div class="bpm-tabs">'+['light','heavy'].map(k=>'<span class="'+((k==='heavy')===Boolean(run.patient?.heavy)?'on':'')+'">'+t(k)+((k==='heavy')===Boolean(run.patient?.heavy)?'<small>'+Math.round(60/(q.period||1))+' BPM</small>':'')+'</span>').join('')+'</div><div class="monitor"><canvas id="ecg" width="540" height="100"></canvas><i class="zone" id="pulseZone"></i><i class="needle" id="needle"><b></b></i></div>'+'<div class="beat-row">'+button('beat','tap','primary')+'<span class="beat-count">'+t('pzBeats')+' <b id="hits"></b><span class="tries">'+t('pzTries')+' <b id="tries"></b></span></span></div>';
    else if(q.kind==='circuit')game='<div class="endpoint"><span class="chip in">⚡ '+t('pzIn')+' →</span></div><div class="pipes">'+q.tiles.map((_,i)=>'<button class="pipe" data-act="tile" data-id="'+i+'" aria-label="'+t('tile')+' '+(i+1)+'"><canvas width="60" height="60"></canvas></button>').join('')+'</div><div class="endpoint end"><span class="chip out">→ '+t('pzOut')+' ✓</span></div>';
    else if(q.kind==='blood')game='<div class="bloodflow"><div class="pump"><span>'+t('pzPump')+'</span><b>100%</b></div>'+'<div class="flow-pipes"><i class="trunk"></i><i class="bar"></i>'+[0,1,2].map(i=>'<i class="drop" data-p="'+i+'"><b class="valve-dot"></b></i>').join('')+'</div>'+'<div class="organs">'+['pzBrain','pzHeart','pzLungs'].map(o=>'<div class="organ"><b>'+t(o)+'</b><strong></strong></div>').join('')+'</div>'+'<div class="valves">'+['pzBrain','pzHeart','pzLungs'].map((o,i)=>'<div class="valve-row"><div><b>'+t(o)+' '+t('pzValve')+'</b><small></small></div><span><button data-act="valve" data-id="'+(i*2)+'" aria-label="−">−</button><em></em><button data-act="valve" data-id="'+(i*2+1)+'" aria-label="+">+</button></span></div>').join('')+'</div></div>';
    else if(q.kind==='energy')game='<div class="energy-top"><span>'+t('pzTotal')+'</span><b>'+q.energy.cur.reduce((a,b)=>a+b,0)+' EU</b></div><div class="modules">'+['pzNeural','pzHeartImplant','pzMotor','pzSensory'].map((m,i)=>'<button class="module" data-act="module" data-id="'+i+'">'+implantIcon[i]+'<b>'+t(m)+'</b><i class="cell"><i></i><u></u><strong></strong></i><small></small><em></em></button>').join('')+'</div>'+'<div class="energy-foot"><span>'+t('pzPer')+'</span><span id="energyMoves"></span></div><p class="energy-hint" id="energyHint"></p>';
    else if(q.kind==='wave')game='<canvas id="waveScope" width="480" height="150"></canvas><div class="wave-sliders">'+['pzAmplitude','pzFrequency','pzPhase'].map((k,i)=>'<div class="wave-row"><b>'+t(k)+'</b><button data-act="wave" data-id="'+(i*2)+'" aria-label="−">−</button><i class="meter"><i></i></i><button data-act="wave" data-id="'+(i*2+1)+'" aria-label="+">+</button></div>').join('')+'</div>';
    else if(q.kind==='maze')game='<div class="maze-top"><span class="tag" id="mazeMoves"></span></div><div class="maze" style="--n:'+q.maze.size+'">'+Array.from({length:q.maze.size**2},(_,i)=>'<i data-cell="'+i+'"></i>').join('')+'</div>'
      +'<div class="maze-pad">'+[['↑',0],['←',3],['↓',2],['→',1]].map(([s,d])=>'<button data-act="maze" data-id="'+d+'" aria-label="'+s+'">'+s+'</button>').join('')+'</div>';
    else if(q.kind==='vein')game='<div class="veins" style="--n:'+q.veins.size+'">'+Array.from({length:q.veins.size**2},(_,i)=>'<button data-act="vein" data-id="'+i+'"></button>').join('')+'</div>';
    else game='<div class="signals">'+symbols.map((s,i)=>'<button class="sig" data-act="signal" data-id="'+i+'">'+s+'<small>'+(i+1)+'</small></button>').join('')+'</div><span class="sequence-line" id="sequenceStatus"></span>';
    panel.innerHTML=heading(title,q.vault?'bonus':'treatment')+'<p>'+t(guide)+'</p><div class="mission-clock">'+t(q.vault?'timeCache':'signalLife')+' <b id="puzzleMission"></b></div><div class="careTop"><span>'+t(q.vault?'bonus':'pzTreatTime')+'</span><span id="seconds"></span></div><div class="timer"><i id="clock"></i></div>'+game;
    // Team puzzle UI: bedside card with the patient on the left, our puzzle on the right.
    const pt=run.patient;
    if(pt&&!q.vault){panel.innerHTML='<div class=\"bedside-layout\">'+bedside(pt.person||0,pt.heavy?'heavy':'light')+'<div class=\"instruments\">'+panel.innerHTML+'</div></div>';paintBedside(pt.person||0,0);}
    modal.classList.toggle('bedside-care',Boolean(pt&&!q.vault));modal.classList.toggle('critical',Boolean(pt?.heavy));
    if(q.kind==='pulse'){
      const g=$('ecg').getContext('2d');g.strokeStyle='#cbf790';g.lineWidth=2.4;g.shadowColor='#cbf790';g.shadowBlur=8;g.lineJoin='round';g.beginPath();g.moveTo(0,54);
      for(const [x,y] of [[75,54],[84,47],[93,55],[160,54],[225,54],[236,48],[249,56],[290,55],[307,64],[323,17],[334,87],[346,49],[361,54],[409,54],[424,44],[439,54],[540,54]])g.lineTo(x,y);
      g.stroke();
    }
    paintPuzzle();panel.querySelector('[data-act="beat"],.pipe,.sig,.veins button,.module')?.focus({preventScroll:true});
  }
  function paintPipes(q){
    const power=C.energized(q.tiles);
    panel.querySelectorAll('.pipe canvas').forEach((can,i)=>{
      const g=can.getContext('2d'),mask=q.tiles[i],on=power.has(i);g.clearRect(0,0,60,60);g.lineCap='round';
      const ends=[[1,30,0],[2,60,30],[4,30,60],[8,0,30]].filter(([port])=>mask&port);
      const route=()=>{g.beginPath();if(ends.length===2&&ends[0][1]!==60-ends[1][1]&&ends[0][2]!==60-ends[1][2]){g.moveTo(ends[0][1],ends[0][2]);g.quadraticCurveTo(30,30,ends[1][1],ends[1][2]);}else for(const [,x,y] of ends){g.moveTo(30,30);g.lineTo(x,y);}g.stroke();};
      g.strokeStyle=on?'#1d3a22':'#2a1d26';g.lineWidth=16;route();
      g.save();if(on){g.shadowColor='#cbf790';g.shadowBlur=10;}g.strokeStyle=on?'#cbf790':'#8a4b58';g.lineWidth=7;route();g.restore();
      can.parentElement.classList.toggle('on',on);
      g.fillStyle='#b8c3d755';g.font='9px Share, monospace';g.fillText(i+1,4,11);
    });
  }
  function paintPuzzle(q=run?.puzzle,final=false){
    if(!q||(page!=='puzzle'&&!final))return;
    if(!final){$('puzzleMission').textContent=clock(q.vault?q.left:run.patient.time);
    const available=q.left;
    $('clock').style.width=Math.max(0,100*available/q.duration)+'%';$('seconds').textContent=available.toFixed(1)+' s';}
    if(q.kind==='pulse'&&final){$('hits').textContent='3 / 3';}
    else if(q.kind==='pulse'){$('needle').style.left=100*run.pulsePhase()+'%';$('hits').textContent=q.hits+' / 3';
      const w=run.pulseWindow(),z=$('pulseZone');z.style.left=(.62-w)*100+'%';z.style.width=w*200+'%';
      const left=run.pulseTries()-q.misses;$('tries').textContent='●'.repeat(left)+'○'.repeat(q.misses);}
    if(q.kind==='circuit') {
      const stamp=q.tiles.join(',');if(panel.dataset.tiles!==stamp){paintPipes(q);panel.dataset.tiles=stamp;}
    }
    if(q.kind==='vein')paintVeins(q.veins);
    if(q.kind==='maze')paintMaze(q.maze);
    if(q.kind==='blood')paintBlood(q.blood);
    if(q.kind==='energy')paintEnergy(q.energy);
    if(q.kind==='wave')paintWave(q.wave);
    if(q.kind==='sequence'){
      const watch=q.elapsed<q.sequence.length*.72+.3,index=Math.floor(q.elapsed/.72);
      const lit=watch && q.elapsed%.72<.52?q.sequence[index]:-1;
      panel.querySelectorAll('.sig').forEach((e,i)=>e.classList.toggle('lit',lit===i));
      $('sequenceStatus').textContent=watch?t('preview'):t('repeat')+' · '+q.hits+' / '+q.sequence.length;
    }
  }
  function paintBlood(b){
    panel.querySelectorAll('.organ').forEach((el,i)=>{el.classList.toggle('ok',b.cur[i]===b.req[i]);el.querySelector('strong').textContent=b.cur[i]+'%';});
    panel.querySelectorAll('.flow-pipes .drop').forEach((el,i)=>el.classList.toggle('ok',b.cur[i]===b.req[i]));
    panel.querySelectorAll('.valve-row').forEach((el,i)=>{el.classList.toggle('ok',b.cur[i]===b.req[i]);el.classList.toggle('sel',b.sel===i);el.querySelector('small').textContent=t('pzRequired')+' '+b.req[i]+'%';el.querySelector('em').textContent=b.cur[i]+'%';});
  }
  function paintEnergy(e){
    panel.querySelectorAll('.module').forEach((el,i)=>{const c=e.cur[i],tg=e.target[i];el.classList.toggle('ok',c===tg);el.classList.toggle('over',c>tg);el.classList.toggle('low',c<tg);el.classList.toggle('src',e.src===i);
      const top=Math.max(80,...e.cur,...e.target);
      el.querySelector('strong').textContent=c;el.querySelector('small').textContent=t('pzTarget')+' '+tg+' EU';el.querySelector('.cell i').style.height=Math.min(100,c/top*100)+'%';el.querySelector('.cell u').style.bottom=Math.min(100,tg/top*100)+'%';
      el.querySelector('em').textContent=t(c===tg?'pzStableEU':c>tg?'pzOver':'pzLow');});
    $('energyHint').textContent=t(e.src<0?'pzSource':'pzDest');$('energyMoves').textContent=t('pzTransfers')+': '+e.moves;
  }
  function paintWave(w){
    panel.querySelectorAll('.wave-row').forEach((el,i)=>{el.classList.toggle('sel',w.sel===i);el.classList.toggle('ok',w.cur[i]===w.target[i]);el.querySelector('.meter i').style.width=(w.cur[i]*25)+'%';});
    const can=$('waveScope');if(!can)return;const g=can.getContext('2d'),W=can.width,H=can.height;g.clearRect(0,0,W,H);
    g.strokeStyle='#26324a';g.lineWidth=1;for(let x=0;x<=W;x+=24){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();}for(let y=0;y<=H;y+=25){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
    const draw=(v,colour,dash)=>{const amp=12+v[0]*13,freq=1+v[1]*.6,ph=v[2]*Math.PI/4;g.setLineDash(dash);g.strokeStyle=colour;g.lineWidth=3;g.beginPath();for(let x=0;x<=W;x+=3){const y=H/2-amp*Math.sin(x/W*Math.PI*2*freq+ph);x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();g.setLineDash([]);};
    draw(w.target,'#33d0ea',[]);draw(w.cur,'#ff6fb5',[8,6]);
  }
  // Bedside card (team design): the patient's sprite, severity and name beside the puzzle.
  function bedside(person,sev){
    const role=t(person===0?'pzTech':'pzCourier');
    return '<figure class="bedside"><div class="patient-stage"><canvas id="patientFigure" width="220" height="234" role="img" aria-label="'+role+'"></canvas></div><figcaption><span class="sev '+sev+'">∿ '+t(sev==='stable'?'pzStable':sev)+'</span><strong>'+role+'</strong></figcaption></figure>';
  }
  function paintBedside(person,frame){
    const can=$('patientFigure');if(!can)return;const g=can.getContext('2d');g.clearRect(0,0,can.width,can.height);g.imageSmoothingEnabled=false;scene.drawPatient(g,person,frame,110,226,1);
  }
  // After a save: the patient looks up, rises and waves on the bedside card, then the run resumes by itself.
  let recoveryTimers=[];
  function clearRecovery(){recoveryTimers.forEach(clearTimeout);recoveryTimers=[];}
  function showRecovery(lifeUp){
    const s=run?.recovered;if(!run||!s){dismiss();return;}
    run.pause();clearRecovery();stopInput();
    // Show the final board (the winning move happened just before this), then flash it in place.
    if(run.lastPuzzle)paintPuzzle(run.lastPuzzle,true);
    page='recovery';
    const tools=panel.querySelector('.instruments');
    if(tools&&$('patientFigure')){
      tools.classList.add('solved');tools.querySelectorAll('button').forEach(b=>b.disabled=true);
      tools.insertAdjacentHTML('beforeend','<div class="solve-stamp" role="status"><b>'+t('pzStabilised')+' ✓</b><span>+'+(run.lastReward||0)+' Khrome'+(lifeUp?' · '+t('pzLife'):'')+'</span></div>');
      const cap=panel.querySelector('.bedside .sev');if(cap){cap.className='sev stable';cap.textContent='∿ '+t('pzStable');}
      const frames=profile.reduced?[3]:[1,2,3];
      frames.forEach((f,i)=>recoveryTimers.push(setTimeout(()=>paintBedside(s.person,f),120+i*380)));
      recoveryTimers.push(setTimeout(()=>{if(page==='recovery')resume();},profile.reduced?1000:1700));
      return;
    }
    open('recovery');
    panel.innerHTML='<div class="bedside-layout">'+bedside(s.person,'stable')+'<div class="instruments care-finish"><p class="kicker">'+t('treatment')+'</p><h2 id="panelTitle">'+t('pzComplete')+'</h2><div class="vital-trace" aria-hidden="true"><svg viewBox="0 0 100 24"><polyline points="0,12 34,12 40,4 46,20 52,12 100,12"/></svg></div><strong class="care-reward">+'+(run.lastReward||0)+' Khrome'+(lifeUp?' · '+t('pzLife'):'')+'</strong></div></div>';
    modal.classList.add('bedside-care');modal.classList.remove('critical');
    const frames=profile.reduced?[3]:[1,2,3];
    frames.forEach((f,i)=>recoveryTimers.push(setTimeout(()=>paintBedside(s.person,f),i*380)));
    recoveryTimers.push(setTimeout(()=>{if(page==='recovery')resume();},profile.reduced?900:1500));
  }
  // First time each puzzle type opens in a run: an instructions card (both clocks frozen). Space or Enter starts it.
  function openPuzzle(){
    const kind=run.puzzle?.vault?'vault':run.puzzle?.kind;
    run.seenPuzzles=run.seenPuzzles||new Set();
    if(kind&&!run.seenPuzzles.has(kind)){run.seenPuzzles.add(kind);run.pause();open('intro');return;}
    open('puzzle');
  }
  function intro(){
    const q=run?.puzzle;if(!q){dismiss();return;}
    const kind=q.kind, guide=kind==='sequence'?'seqHelp':kind+'Help';
    panel.innerHTML=heading(kind,'pzNew')+'<p>'+t(guide)+'</p><dl class="guide"><dt>'+t('controls')+'</dt><dd>'+t('pzKeys_'+kind)+'</dd></dl><div class="actions"><button class="primary" data-act="introGo">'+t('pzStart')+'</button></div>';
  }
  // Mind Over Matter design: small line icons for the implant cards.
  const implantIcon=['<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V4z"/>',
    '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/><path d="M7 12h3l1.3-2 2 4 1.3-2H17"/>',
    '<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3"/>',
    '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'].map(p=>'<svg class="mod-icon" viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>');
  // Speed gauge: boxy seven-segment digits (unlit segments stay faintly visible, like an LCD clock).
  let speedShown=-1;
  const SEG={a:[4,0,16,5],b:[19,4,5,16],c:[19,24,5,16],d:[4,39,16,5],e:[0,24,5,16],f:[0,4,5,16],g:[4,19.5,16,5]};
  const LIT=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcdfg'];
  function segments(n){
    const digits=String(n).padStart(3,' ');
    return '<svg class="seg" viewBox="0 0 90 44" aria-hidden="true">'+[...digits].map((ch,i)=>{const on=ch===' '?'':LIT[+ch];
      return '<g transform="translate('+(i*31)+',0)">'+Object.entries(SEG).map(([k,[x,y,w,h]])=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" class="'+(on.includes(k)?'on':'off')+'"/>').join('')+'</g>';}).join('')+'</svg>';
  }
  function paintMaze(m){
    const stamp=m.pos+':'+m.moves;if(panel.dataset.maze===stamp)return;panel.dataset.maze=stamp;
    panel.querySelectorAll('.maze i').forEach((cell,i)=>{cell.className=m.walls[i]?'wall':i===m.pos?'signal':i===m.exit?'exit':'';});
    $('mazeMoves').textContent=t('moves')+': '+m.moves;
  }
  // Vein Connect node icons: drawn shapes, so each one sits exactly in the centre of its ring.
  const VEIN_NAMES=['heart','cross','diamond','drop'];
  const VEIN_ICONS=['<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>',
    '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>',
    '<path d="M12 3l8 9-8 9-8-9z"/>',
    '<path d="M12 3.5c3.2 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.8-6.4 6-11z"/>'].map(p=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>');
  function paintVeins(board){
    const signature=JSON.stringify(board.paths);
    if(panel.dataset.veins===signature)return;
    panel.dataset.veins=signature;
    const n=board.size||5;
    const marks=VEIN_ICONS;
    panel.querySelectorAll('.veins button').forEach((el,i)=>{
      const end=board.pairs.findIndex(pair=>pair.includes(i));
      const pathIndex=board.paths.findIndex(path=>path.includes(i));
      const colour=end>=0?end:pathIndex;
      el.style.setProperty('--vessel',['#ff989e','#8aefdf','#f5cd80','#c9a5ff'][colour]||'transparent');
      const path=board.paths[pathIndex]||[],at=path.indexOf(i);
      const directions=at<0?[]:[path[at-1],path[at+1]].filter(Number.isInteger).map(cell=>({1:'east','-1':'west',[n]:'south',[-n]:'north'})[cell-i]);
      const tail=at>0&&at===path.length-1&&!board.pairs[pathIndex].includes(i);
      el.classList.toggle('tail',tail);el.classList.toggle('lit',at>=0);
      el.innerHTML=directions.map(d=>'<i class="'+d+'"></i>').join('')+(directions.length?'<i class="hub"></i>':'')+(end>=0?'<b>'+marks[end]+'</b>':'');
      el.setAttribute('aria-label',(Math.floor(i/n)+1)+', '+(i%n+1)+(end>=0?' '+VEIN_NAMES[end]:''));
    });
  }
  let tracing=null;
  panel.addEventListener('pointerdown',e=>{
    const cell=e.target.closest('[data-act="vein"]');if(!cell||tracing!==null)return;
    tracing=e.pointerId;panel.setPointerCapture(e.pointerId);e.preventDefault();run.input(Number(cell.dataset.id));paintPuzzle();
  });
  panel.addEventListener('pointermove',e=>{
    if(tracing!==e.pointerId||run?.puzzle?.kind!=='vein')return;
    const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-act="vein"]');
    if(cell){run.input(Number(cell.dataset.id),true);paintPuzzle();}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(type,()=>{tracing=null;});
  // Mouse wheel scrolls the outfit wheel sideways.
  panel.addEventListener('wheel',e=>{const w=e.target.closest('.outfit-wheel');if(!w||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;e.preventDefault();w.scrollLeft+=e.deltaY;},{passive:false});
  function render(){
    delete panel.dataset.tiles;delete panel.dataset.veins;
    if(page==='shop')return shop();
    if(page==='intro')return intro();
    if(page==='puzzle')return puzzle();
    if(page==='settings'){
      const langBtn=(code,label)=>'<button class="'+(profile.lang===code?'primary':'secondary')+'" data-act="setLang" data-id="'+code+'" aria-pressed="'+(profile.lang===code)+'">'+label+'</button>';
      panel.innerHTML=heading('settings','standby')+'<dl class="guide settings"><dt>'+t('language')+'</dt><dd><div class="actions">'+langBtn('en','English')+langBtn('ko','한국어')+'</div></dd><dt>'+t('soundLabel')+'</dt><dd><div class="actions"><button class="secondary" disabled>'+t('soundSoon')+'</button></div></dd></dl>';return;
    }
    if(page==='help'){
      const keys=[['walkKeys','walkHelp'],['downKeys','downHelp'],['keyJump','help1'],['keyCare','help3'],['keyPuzzle','helpPuzzle'],['keyVein','helpVein']];
      panel.innerHTML=heading('controls','standby')+'<dl class="guide">'+keys.map(([k,d])=>'<dt>'+t(k)+'</dt><dd>'+t(d)+'</dd>').join('')+'<dt>Space / 1–9</dt><dd>'+t('help4')+'</dd></dl><p>'+t('rules')+'</p><p>'+t('padGuide')+'</p>';return;
    }
    if(page==='paused'){
      panel.innerHTML=heading('pauseTitle','dispatch')+'<div class="actions">'+button('resume','resume','primary')+button('help','controls')+button('settings','settings')+button('flatline','endRun','danger')+'</div>';return;
    }
    if(page==='result'){
      const won=run.state==='won';
      const stage=C.stages[run.stageIndex];
      const next=won&&run.stageIndex<C.stages.length-1;
      const metrics=[[t('missionTime'),clock(run.elapsed)],[t('rescues'),run.heals],[t('earned'),run.credits+' K'],[t('distance'),Math.floor(run.distance)+' m']];
      panel.innerHTML='<p class="kicker">'+localName(stage.title)+'</p><h2 id="panelTitle"'+(won?'':' class="flatline"')+'>'+t(won?'won':'lost')+'</h2>'+(won?'<p>'+t('afterWin')+'</p>':'')+'<div class="metrics">'+metrics.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div><div class="actions">'+(next?button('nextStage','nextStage','primary'):'')+button('start','again',next?'secondary':'primary')+button('leave','route')+'</div>';
    }
  }
  function clock(seconds){const n=Math.max(0,Math.ceil(seconds));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
  function hud(){
    if(!run)return;
    const stage=C.stages[run.stageIndex];
    const kmh=Math.min(999,Math.round(run.velocity*C.METRES_PER_PIXEL*3.6));
    if(speedShown!==kmh){speedShown=kmh;$('speedRead').innerHTML=segments(kmh);$('speedRead').setAttribute('aria-label',kmh+' km/h');}
    $('overdrive').hidden=run.boost<=0;$('play').classList.toggle('boosting',run.boost>0);
    $('boostBar').value=run.boost/run.stats.boost;$('boostTime').textContent=run.boost.toFixed(1)+' s';
    $('runCoins').textContent=run.credits;
    const bonus=run.netRun;$('speedBonus').hidden=!bonus;
    if(bonus){$('speedBonus').textContent='+'+Math.round((bonus.speed-1)*100)+'%';$('speedBonus').className=bonus.kind;}
    const net=run.netRun;$('netRun').hidden=!net;
    if(net){$('netRun').className='net-run '+net.kind;$('netRunLabel').textContent=t(net.kind==='red'?'netRed':'netBlue')+' · ×'+net.khrome+' Khrome';$('netRunTime').textContent=Math.ceil(net.left)+' s';}
    $('dodge').classList.toggle('ready',run.cooldown<=0&&!run.abilitiesLocked);$('dodge').classList.toggle('locked',run.abilitiesLocked);$('dodgeFill').style.transform='scaleY('+Math.min(1,run.cooldown/2)+')';
    $('hearts').textContent='♥'.repeat(run.lives);$('score').textContent=run.heals;$('dist').textContent=Math.floor(run.distance)+' m';
    const p=run.patient;
    const call=p?(p.retry>0?t('retryCall'):p.x<run.player.x-48?t('passed'):t(p.heavy?'heavy':'light')+' · '+Math.max(0,Math.round((p.x-run.player.x)*C.METRES_PER_PIXEL))+' m  ·  '+t('approach')):'';
    $('callout').textContent=run.nearDoor&&!run.nearPatient?t('door'):call;
    $('notice').textContent=messageTime>0?t(message):'';
    if(!storageIssue)$('channel').textContent=t('stage')+' 0'+(run.stageIndex+1)+' / 04 · '+localName(C.stages[run.stageIndex].title)+(run.boost>0?' · ⚡ '+run.boost.toFixed(1)+' s':'');
  }
  function action(act,id,level){
    if(act==='lang'){profile.lang=profile.lang==='en'?'ko':'en';save();locale();return;}
    if(act==='sound'){profile.muted=!profile.muted;unlockAudio();beep(440);save();locale();return;}
    if(act==='crew'||act==='gear'){if(run&&['running','puzzle','paused'].includes(run.state))return;tab=act;auxiliary('shop');return;}
    if(act==='flatline'){dismiss();run?.abandon();return;}
    if(act==='tab'){tab=id;shop();return;}
    if(act==='help'){auxiliary('help');return;}
    if(act==='settings'){auxiliary('settings');return;}
    if(act==='introGo'){resume();return;}
    if(act==='setLang'){profile.lang=id==='ko'?'ko':'en';save();locale();return;}
    if(act==='home'){if(run)pause();return;}
    if(act==='leave'){home();return;}
    if(act==='close'){close();return;}
    if(act==='start'){start();return;}
    if(act==='nextStage'&&run?.state==='won'&&run.stageIndex+1<C.stages.length){
      selectedStage=profile.stage=run.stageIndex+1;start();return;
    }
    if(act==='pause'){pause();return;}
    if(act==='resume'){resume();return;}
    if(act==='route'&&!run&&C.stages[Number(id)]){selectedStage=profile.stage=Number(id);save();routeCards();$('routeTabs').querySelector('[aria-pressed="true"]').focus({preventScroll:true});return;}
    if(act==='drop'){run?.drop();return;}
    if(act==='jump'){run?.jump();return;}
    if(act==='dash'){run?.dash();return;}
    if(act==='interact'){run?.interact();return;}
    if(['tile','beat','signal','vein','maze','valve','module','wave'].includes(act)){run?.input(Number(id||0));paintPuzzle();return;}
    if(act==='outfits'){openOutfit=openOutfit===id?null:id;shop();panel.querySelector('[data-act="outfits"][data-id="'+id+'"]')?.focus({preventScroll:true});return;}
    if(act==='wear'){const [cid,sid]=String(id).split(':');if(C.equipFor(profile,cid,sid)){save();lobby();shop();beep(520);panel.querySelector('[data-act="wear"][data-id="'+id+'"]')?.focus({preventScroll:true});}return;}
    const changed=act==='select' ? C.selectCharacter(profile,id)
      : act==='equip' ? C.equipSkin(profile,id)
      : act==='level' && C.setLevel(profile,id,Number(level));
    if(changed){
      save();lobby();shop();beep(520);
      panel.querySelector('[data-act="'+act+'"][data-id="'+id+'"][aria-pressed="true"]')?.focus({preventScroll:true});
    }
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(['jump','vein'].includes(b?.dataset.act)&&e.detail>0)return;if(b&&!b.disabled)action(b.dataset.act,b.dataset.id,b.dataset.level);});
  modal.addEventListener('cancel',e=>{e.preventDefault();close();});
  // If the browser closes the dialog itself (repeated Esc can skip our cancel handler), resync so the game never freezes.
  modal.addEventListener('close',()=>{
    if(!page)return;
    const was=page;page='';
    if(run?.state==='paused'){resume();return;}
    if(run?.state==='puzzle'||was==='puzzle')open('puzzle');
  });
  const jumpKeys=['KeyW'];
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(page==='intro'){if(['Space','Enter'].includes(e.code)){e.preventDefault();swallowSpace=e.code==='Space';resume();}return;}
    if(page==='puzzle'){
      // Vein Connect: WASD or arrows move the cursor; hold Space on a node and steer to draw a vessel.
      if(run.puzzle?.kind==='vein'){
        const cells=[...panel.querySelectorAll('.veins button')];let i=cells.indexOf(document.activeElement);if(i<0)i=0;
        if(e.code==='Space'){e.preventDefault();veinHold=true;run.input(i);paintPuzzle();return;}
        const vn=run.puzzle.veins.size||5;
        const dir={KeyW:-vn,ArrowUp:-vn,KeyS:vn,ArrowDown:vn,KeyA:-1,ArrowLeft:-1,KeyD:1,ArrowRight:1}[e.code];
        if(dir!==undefined){e.preventDefault();const x=i%vn;if((dir===-1&&x===0)||(dir===1&&x===vn-1))return;const j=i+dir;if(j<0||j>=vn*vn)return;
          cells[j].focus({preventScroll:true});if(veinHold){run.input(j,true);paintPuzzle();}return;}
      }
      if(['blood','wave'].includes(run.puzzle?.kind)){const st=run.puzzle[run.puzzle.kind];const k={KeyW:-1,KeyS:1,ArrowUp:-1,ArrowDown:1}[e.code];if(k!==undefined){e.preventDefault();st.sel=(st.sel+k+3)%3;paintPuzzle();return;}const d={KeyA:0,KeyD:1,ArrowLeft:0,ArrowRight:1}[e.code];if(d!==undefined){e.preventDefault();run.input(st.sel*2+d);paintPuzzle();return;}}
      if(run.puzzle?.kind==='maze'){const d={KeyW:0,KeyD:1,KeyS:2,KeyA:3,ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3}[e.code];if(d!==undefined){e.preventDefault();run.input(d);paintPuzzle();return;}}
      const grid=panel.querySelector('.veins,.pipes,.signals,.modules');
      const arrows={KeyA:-1,KeyD:1,KeyW:-1,KeyS:1,ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1};
      if(grid && Object.hasOwn(arrows,e.code)){
        e.preventDefault();
        const cols=({vein:run.puzzle.veins?.size||5,circuit:4,energy:2})[run.puzzle.kind]||4;
        const step=arrows[e.code]*(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code)?cols:1);
        const cells=[...grid.querySelectorAll('button')], index=cells.indexOf(document.activeElement);
        cells[Math.max(0,Math.min(cells.length-1,index+step))].focus({preventScroll:true});return;
      }
      if(e.code==='Backspace'){e.preventDefault();run.fail();return;}
      if(e.code==='KeyP'){e.preventDefault();pause();return;}
      if(['Space','Enter'].includes(e.code) && run.puzzle.kind==='pulse'){e.preventDefault();run.input(0);}
      else if(/^[1-9]$/.test(e.key)&&['circuit','sequence'].includes(run.puzzle.kind)){e.preventDefault();run.input(Number(e.key)-1);}
      return;
    }
    if(page==='paused'&&e.code==='KeyP'){resume();return;}
    if(page||!run||run.state!=='running')return;
    if(e.code==='KeyD'){e.preventDefault();if(!e.repeat)run.dash();}
    if(e.code==='KeyS'){e.preventDefault();if(!e.repeat)run.down(true);}
    if(jumpKeys.includes(e.code)){e.preventDefault();held.add(e.code);run.jump();}
    if(e.code==='Space'){e.preventDefault();run.interact();}
    if(['KeyP','Escape'].includes(e.code)){e.preventDefault();pause();}
  });
  document.addEventListener('keyup',e=>{if(e.code==='Space'&&run?.state==='running'&&!page)e.preventDefault();
    if(e.code==='Space'&&(swallowSpace||(page==='puzzle'&&run?.puzzle?.kind==='vein'))){e.preventDefault();swallowSpace=false;veinHold=false;}held.delete(e.code);walking.delete(e.code);sprintButtons.delete(e.code);if(e.code==='KeyS')run?.down(false);});
  function suspend(){stopInput();if(run&&['running','puzzle'].includes(run.state))pause();}
  window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  window.addEventListener('pagehide',()=>{if(run)save();});
  let lastButtons=[];
  function pollPad(){
    let pad;try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);}catch(_){}
    if(!pad){stick=0;sprintButtons.delete('pad');held.delete('pad');lastButtons=[];return;}
    const buttons=pad.buttons.map(b=>b.pressed);
    const prev=lastButtons,edges=buttons.map((v,i)=>v&&!prev[i]);lastButtons=buttons;
    if(edges[9]&&run){if(page==='paused')resume();else if(!page||page==='puzzle')pause();return;}
    if(!page&&run?.state==='running'){
      const analog=pad.axes?.[0]||0, triggers=(pad.buttons[7]?.value||0)-(pad.buttons[6]?.value||0);stick=buttons[14]?-1:buttons[15]?1:Math.abs(triggers)>.1?triggers:Math.abs(analog)>.22?analog:0;
      if(buttons[5])sprintButtons.add('pad');else sprintButtons.delete('pad');
      if(edges[13])run.down(true);else if(!buttons[13]&&prev[13])run.down(false);
      if(edges[0])run.jump();
      if(buttons[0])held.add('pad');else held.delete('pad');
      if(edges[2])run.dash();if(edges[1])run.interact();return;
    }
    stick=0;held.delete('pad');
    const root=modal.open?modal:document.body;
    const choices=Array.from(root.querySelectorAll('button:not(:disabled)')).filter(b=>b.offsetWidth>0);
    if(!choices.length)return;
    let at=choices.indexOf(document.activeElement);
    const cols=page==='puzzle'?({vein:run.puzzle.veins?.size||5,circuit:4,energy:2}[run.puzzle.kind]||1):1;
    const step=edges[12]?-cols:edges[13]?cols:edges[14]?-1:edges[15]?1:0;
    if(step){at=(Math.max(0,at)+step+choices.length)%choices.length;choices[at].focus();}
    if(edges[0]){(choices[at]||root.querySelector('.primary')||choices[0]).click();}
    if(edges[1]&&page)close();
  }
  function resize(){
    const can=$('world'),width=$('screen').clientWidth;
    can.width=width<600?Math.max(450,Math.round(width*1.25)):960;if(run)run.sight=Math.min(485,can.width-175);
  }
  window.addEventListener('resize',resize);
  // Main-menu background: subtle per-district particles behind the title (rain, petals, lantern embers, ash).
  const fx={stage:-1,parts:[],w:0,h:0};
  // Main menu: the four crew run as a pack along a neon street line, drifting and overtaking each other.
  const crewPack=[0,1,2,3].map(i=>({i,phase:i*1.7,rate:13+i*.9,drift:i*1.9,lane:i}));
  function menuCrew(g,w,h,dt,still){
    const ground=h*.93,scale=Math.max(1.1,h*.0026),spacing=46*scale,lead=w*.84;
    if(!still){g.save();const line=g.createLinearGradient(w*.35,0,w,0);line.addColorStop(0,'#7fe6ff00');line.addColorStop(1,'#7fe6ffaa');
      g.strokeStyle=line;g.lineWidth=2;g.shadowColor='#7fe6ff';g.shadowBlur=10;g.beginPath();g.moveTo(w*.35,ground+3);g.lineTo(w,ground+3);g.stroke();g.restore();}
    for(const m of [...crewPack].sort((a,b)=>a.lane-b.lane)){
      if(!still){m.phase+=dt*m.rate;m.drift+=dt*(.35+m.i*.07);}
      const x=lead-m.i*spacing+Math.sin(m.drift)*spacing*.55,y=ground-m.lane*3*scale;
      if(!still){g.save();g.strokeStyle='#dff8ff33';g.lineWidth=1.5;for(let k=0;k<3;k++){const sy=y-(18+k*14)*scale,len=(30+((m.phase*7+k*13)%24))*scale;g.beginPath();g.moveTo(x-14*scale,sy);g.lineTo(x-14*scale-len,sy);g.stroke();}g.restore();}
      scene.menuRunner(g,m.i,x,y,still?0:m.phase,scale);
    }
  }
  function posterFx(dt){
    const can=$('posterFx'),poster=$('poster');
    if(poster.hidden||document.hidden)return;
    const g=can.getContext('2d');
    const w=poster.clientWidth,h=poster.clientHeight;
    if(profile.reduced){if(w!==fx.w||h!==fx.h){fx.w=can.width=w;fx.h=can.height=h;}g.clearRect(0,0,w,h);menuCrew(g,w,h,0,true);return;}
    if(w!==fx.w||h!==fx.h){fx.w=can.width=w;fx.h=can.height=h;fx.stage=-1;}
    const kind=selectedStage, rnd=Math.random;
    const make=(fresh)=>{
      const p={x:rnd()*w,y:fresh?rnd()*h:(kind<2?-20:h+20),s:rnd(),a:rnd()*6.28,ph:rnd()*6.28};
      if(kind===0){p.vx=-120;p.vy=650+p.s*350;p.len=10+p.s*10;}
      else if(kind===1){p.vx=-18-p.s*14;p.vy=30+p.s*30;p.spin=(rnd()-.5)*3;}
      else if(kind===2){p.vx=(rnd()-.5)*8;p.vy=-(14+p.s*22);}
      else {p.vx=-22-p.s*18;p.vy=-(18+p.s*26);}
      return p;
    };
    const target=Math.round(w*h/(kind===0?7000:kind===1?26000:22000));
    if(fx.stage!==kind){fx.stage=kind;fx.parts=Array.from({length:target},()=>make(true));}
    g.clearRect(0,0,w,h);
    for(const p of fx.parts){
      p.ph+=dt*2;p.x+=(p.vx+(kind===1?Math.sin(p.ph)*16:0))*dt;p.y+=p.vy*dt;
      if(p.y>h+30||p.y<-30||p.x<-30||p.x>w+30)Object.assign(p,make(false));
      if(kind===0){g.strokeStyle='rgba(175,195,255,'+(.16+p.s*.18)+')';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+p.vx*.02,p.y-p.len);g.stroke();}
      else if(kind===1){p.a+=p.spin*dt;g.save();g.translate(p.x,p.y);g.rotate(p.a);g.fillStyle='rgba(255,170,205,'+(.45+p.s*.3)+')';g.beginPath();g.ellipse(0,0,4+p.s*2,2+p.s,0,0,6.28);g.fill();g.restore();}
      else {const glow=.35+.3*Math.sin(p.ph*1.7);g.fillStyle=kind===2?'rgba(255,196,110,'+glow+')':'rgba(255,128,64,'+glow+')';g.beginPath();g.arc(p.x,p.y,1.2+p.s*1.6,0,6.28);g.fill();}
    }
    menuCrew(g,w,h,dt,false);
  }
  function frame(now){
    const elapsedFrame=Math.max(0,(now-(previous||now))/1000);
    const dt=Math.min(.05,elapsedFrame);previous=now;pollPad();posterFx(dt);
    if(run){
      if(['running','puzzle'].includes(run.state)){
        run.move(0);
        if(run.state==='running'&&chapterTime>0){chapterTime-=dt;if(chapterTime<=0)$('chapter').hidden=true;}
        const travelling=run.state==='running';run.update(elapsedFrame,held.size>0);if(travelling)elapsed+=dt;messageTime=Math.max(0,messageTime-dt);
        if(!profile.muted){
          bassTick-=dt;if(bassTick<=0){bassTick=run.boost>0?.21:[.36,.29,.32,.26][run.stageIndex];
            const notes=[[55,82.41,110,82.41,65.41,98,130.81,98],[73.42,110,130.81,146.83,98,110,146.83,164.81],[65.41,98,146.83,130.81,73.42,98,110,130.81],[55,55,82.41,65.41,55,110,65.41,98]][run.stageIndex];
            beep(notes[bassStep++%8],.23,'triangle',.023);}
        }
      }
      if(run.state==='lost'){run.drift(elapsedFrame);elapsed+=dt;}
      scene.paint($('world'),run,profile,elapsed,held.size>0,run.patient?t(run.patient.heavy?'heavy':'light'):'');
      hud();paintPuzzle();
    }
    requestAnimationFrame(frame);
  }
  scene.art.addEventListener('load',()=>{lobby();if(page==='shop')shop();});
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)profile.reduced=true;
  locale();requestAnimationFrame(frame);
  if(new URLSearchParams(location.search).has('test'))window.__BLUE_TEST__={get run(){return run;},profile,save};
})();
