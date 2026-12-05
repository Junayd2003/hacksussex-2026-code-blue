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
  let run=null, page='', tab='crew', message='', messageTime=0, elapsed=0, previous=0;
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
  function stopInput(){held.clear();walking.clear();sprintButtons.clear();stick=0;run?.move(0);}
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
    $('objectiveCount').textContent=(stage.length/1000).toFixed(1)+' km · '+t('shortGoal');
  }
  function chapter(){
    const stage=C.stages[run.stageIndex];
    $('chapterKicker').textContent=t('stage')+' 0'+(run.stageIndex+1)+' / 04  ·  '+localName(stage.city);
    $('chapterName').textContent=localName(leg===0?stage.title:stage.legs[leg]);
    $('chapter').hidden=chapterTime<=0;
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
  const button=(action,key,cls='secondary',other='')=>'<button class="'+cls+'" data-act="'+action+'" '+other+'>'+t(key)+'</button>';
  const heading=(key,section)=>'<p class="kicker">'+t(section)+'</p><h2 id="panelTitle">'+t(key)+'</h2>';
  function locale(){
    document.documentElement.lang=profile.lang;
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
    document.querySelectorAll('.lang').forEach(e=>{e.textContent=profile.lang==='ko'?'EN':'한국어';e.setAttribute('aria-label',t('lang'));});
    document.querySelector('.sound').setAttribute('aria-label',t(profile.muted?'soundOn':'soundOff'));
    document.querySelector('.sound').setAttribute('aria-pressed',String(!profile.muted));
    $('close').setAttribute('aria-label',t('close'));$('pause').setAttribute('aria-label',t('pause'));
    $('world').setAttribute('aria-label',t('pitch'));
    routeCards();lobby(); if(page) render(); hud();if(run)chapter();
  }
  function lobby(){
    $('credits').textContent=profile.wallet.toLocaleString();
    const icon=$('boltLegend').getContext('2d');icon.clearRect(0,0,42,32);icon.drawImage(scene.boostIcon,0,0,42,32);
    $('lifetime').textContent=profile.rescued.toLocaleString();
    $('name').textContent=name(character());$('outfit').textContent=t(costume());scene.portrait($('portrait'),character());
    $('channel').textContent=storageIssue?t(storageIssue):run?localName(C.stages[run.stageIndex].title):t('board');
    $('channel').classList.toggle('storage',Boolean(storageIssue));
    const illustration=$('posterRunner').getContext('2d');
    illustration.clearRect(0,0,150,150);
    scene.model(illustration,scene.outfit(character(),C.SKINS.find(s=>s.id===costume())),75,148,145);
  }
  function open(pageName){
    stopInput();page=pageName;render();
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
    if(page==='puzzle'){ pause();return; }
    if(page==='result'){ home();return; }
    if(page==='paused'){ resume();return; }
    if(run?.state==='paused'){open('paused');return;}
    if(run && ['won','lost'].includes(run.state)){open('result');return;}
    dismiss();
  }
  function start(){
    dismiss();receipt=wallet?crypto.randomUUID():null;previous=performance.now();unlockAudio();message='';messageTime=0;run=new C.Run(profile,Math.random,event,selectedStage);leg=0;chapterTime=2.0;chapter();$('routes').hidden=true;toast('launchHint');
    $('poster').hidden=true;$('play').hidden=false;$('pad').hidden=false;resize();
    hud();lobby();beep(330);$('pause').focus({preventScroll:true});
  }
  function home(){
    if(run)save();
    dismiss();run=null;selectedStage=profile.stage;$('routes').hidden=false;routeCards();$('poster').hidden=false;$('play').hidden=true;$('pad').hidden=true;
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
      case 'puzzle':open('puzzle');beep(460);return;
      case 'won':case 'lost':open('result');beep(key==='won'?780:120,.27);return;
      case 'healed':case 'lifeUp':case 'vaultClear':
        recordKhrome();dismiss();toast(key);beep(key==='lifeUp'?960:740,.24);break;
      case 'vaultLost':case 'retry':case 'criticalLost':case 'lightLost':
        dismiss();toast(key);beep(155,.17);break;
      case 'incident':case 'stagger':case 'shotHit':toast(key);beep(100,.18);break;
      case 'beat':case 'turn':beep(key==='beat'?600:320);break;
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
      const active=c.id===profile.selected;
      return '<article class="entry '+(active?'chosen':'')+'"><canvas data-face="'+c.id+'" width="146" height="154"></canvas><h3>'+name(c)+'</h3>'+choice('select',c.id,t(active?'selected':'select'),active)+'</article>';
    }).join('');
    if(tab==='outfits')content=C.SKINS.map(s=>{
      const active=costume()===s.id;
      return '<article class="entry '+(active?'chosen':'')+'"><canvas data-suit="'+s.id+'" width="150" height="128"></canvas><h3>'+t(s.id)+'</h3>'+choice('equip',s.id,t(active?'equipped':'equip'),active)+'</article>';
    }).join('');
    if(tab==='gear')content=C.UPGRADES.map(u=>{
      const lv=profile.upgrades[u.id];
      const levels=Array.from({length:u.max+1},(_,n)=>'<button data-act="level" data-id="'+u.id+'" data-level="'+n+'" aria-pressed="'+(n===lv)+'" aria-label="'+t(u.id)+' · '+t('cap')+' '+n+'">'+n+'</button>').join('');
      return '<article class="entry"><span class="tag">'+t('cap')+' '+lv+' / '+u.max+'</span><h3>'+t(u.id)+'</h3><p>'+t(u.id+'Info')+'</p><div class="levels">'+levels+'</div></article>';
    }).join('');
    panel.innerHTML=heading(tab==='crew'?'roster':tab==='gear'?'gear':'outfits','standby')+'<div class="tabs">'+['crew','outfits','gear'].map(k=>button('tab',k,k===tab?'active':'','data-id="'+k+'"')).join('')+'</div><div class="grid">'+content+'</div>'+(tab==='gear'&&run?.state==='paused'?'<p>'+t('next')+'</p>':'');
    panel.querySelectorAll('[data-face]').forEach(can=>scene.portrait(can,C.CHARACTERS.find(c=>c.id===can.dataset.face)));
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
    if(q.kind==='pulse')game='<div class="monitor"><canvas id="ecg" width="540" height="100"></canvas><i class="zone" style="left:'+((.62-run.stats.window)*100)+'%;width:'+run.stats.window*200+'%"></i><i class="needle" id="needle"></i></div>'+button('beat','tap','primary')+' <span id="hits" class="tag"></span>';
    else if(q.kind==='circuit')game='<div class="endpoint">'+t('source')+'</div><div class="pipes">'+q.tiles.map((_,i)=>'<button class="pipe" data-act="tile" data-id="'+i+'" aria-label="'+t('tile')+' '+(i+1)+'"><canvas width="60" height="60"></canvas></button>').join('')+'</div><div class="endpoint end">'+t('sink')+'</div>';
    else if(q.kind==='vein')game='<div class="veins">'+Array.from({length:25},(_,i)=>'<button data-act="vein" data-id="'+i+'"></button>').join('')+'</div>';
    else game='<div class="signals">'+symbols.map((s,i)=>'<button class="sig" data-act="signal" data-id="'+i+'">'+s+'<small>'+(i+1)+'</small></button>').join('')+'</div><span class="sequence-line" id="sequenceStatus"></span>';
    panel.innerHTML=heading(title,q.vault?'bonus':'treatment')+'<p>'+t(guide)+'</p><div class="mission-clock">'+t(q.vault?'timeCache':'signalLife')+' <b id="puzzleMission"></b></div><div class="careTop"><span>'+t(q.vault?'bonus':run.patient.heavy?'heavy':'light')+'</span><span id="seconds"></span></div><div class="timer"><i id="clock"></i></div>'+game;
    if(q.kind==='pulse'){
      const g=$('ecg').getContext('2d');g.strokeStyle='#a2cfb5';g.lineWidth=2;g.beginPath();g.moveTo(0,54);
      for(const [x,y] of [[75,54],[84,47],[93,55],[160,54],[225,54],[236,48],[249,56],[290,55],[307,64],[323,17],[334,87],[346,49],[361,54],[409,54],[424,44],[439,54],[540,54]])g.lineTo(x,y);
      g.stroke();
    }
    paintPuzzle();panel.querySelector('[data-act="beat"],.pipe,.sig,.veins button')?.focus({preventScroll:true});
  }
  function paintPipes(q){
    const power=C.energized(q.tiles);
    panel.querySelectorAll('.pipe canvas').forEach((can,i)=>{
      const g=can.getContext('2d'),mask=q.tiles[i];g.clearRect(0,0,60,60);g.strokeStyle=power.has(i)?'#cbf790':'#a6b8d6';g.lineWidth=8;
      for(const [port,x,y] of [[1,30,0],[2,60,30],[4,30,60],[8,0,30]])if(mask&port){g.beginPath();g.moveTo(30,30);g.lineTo(x,y);g.stroke();}
      g.fillStyle=g.strokeStyle;g.fillRect(25,25,10,10);g.fillStyle='#b8c3d7';g.font='10px monospace';g.fillText(i+1,3,11);
    });
  }
  function paintPuzzle(){
    const q=run?.puzzle;if(!q||page!=='puzzle')return;
    $('puzzleMission').textContent=clock(q.vault?q.left:run.patient.time);
    const available=q.left;
    $('clock').style.width=Math.max(0,100*available/q.duration)+'%';$('seconds').textContent=available.toFixed(1)+' s';
    if(q.kind==='pulse'){$('needle').style.left=100*run.pulsePhase()+'%';$('hits').textContent=q.hits+' / 3';}
    if(q.kind==='circuit') {
      const stamp=q.tiles.join(',');if(panel.dataset.tiles!==stamp){paintPipes(q);panel.dataset.tiles=stamp;}
    }
    if(q.kind==='vein')paintVeins(q.veins);
    if(q.kind==='sequence'){
      const watch=q.elapsed<q.sequence.length*.72+.3,index=Math.floor(q.elapsed/.72);
      const lit=watch && q.elapsed%.72<.52?q.sequence[index]:-1;
      panel.querySelectorAll('.sig').forEach((e,i)=>e.classList.toggle('lit',lit===i));
      $('sequenceStatus').textContent=watch?t('preview'):t('repeat')+' · '+q.hits+' / '+q.sequence.length;
    }
  }
  function paintVeins(board){
    const signature=JSON.stringify(board.paths);
    if(panel.dataset.veins===signature)return;
    panel.dataset.veins=signature;
    const marks=['♥','✚','◆'];
    panel.querySelectorAll('.veins button').forEach((el,i)=>{
      const end=board.pairs.findIndex(pair=>pair.includes(i));
      const pathIndex=board.paths.findIndex(path=>path.includes(i));
      const colour=end>=0?end:pathIndex;
      el.style.setProperty('--vessel',['#ff989e','#8aefdf','#f5cd80'][colour]||'transparent');
      const path=board.paths[pathIndex]||[],at=path.indexOf(i);
      const directions=at<0?[]:[path[at-1],path[at+1]].filter(Number.isInteger).map(cell=>({1:'east','-1':'west',5:'south','-5':'north'})[cell-i]);
      el.innerHTML=directions.map(d=>'<i class="'+d+'"></i>').join('')+(end>=0?'<b>'+marks[end]+'</b>':'');
      el.setAttribute('aria-label',(Math.floor(i/5)+1)+', '+(i%5+1)+(end>=0?' '+marks[end]:''));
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
  function render(){
    delete panel.dataset.tiles;delete panel.dataset.veins;
    if(page==='shop')return shop();
    if(page==='puzzle')return puzzle();
    if(page==='help'){
      const keys=[['walkKeys','walkHelp'],['runKeys','runHelp'],['downKeys','downHelp'],['keyJump','help1'],['keyDash','help2'],['keyCare','help3']];
      panel.innerHTML=heading('controls','standby')+'<dl class="guide">'+keys.map(([k,d])=>'<dt>'+t(k)+'</dt><dd>'+t(d)+'</dd>').join('')+'<dt>Space / 1–9</dt><dd>'+t('help4')+'</dd></dl><p>'+t('rules')+'</p><p>'+t('padGuide')+'</p>';return;
    }
    if(page==='paused'){
      panel.innerHTML=heading('pauseTitle','dispatch')+'<div class="actions">'+button('resume','resume','primary')+button('crew','crew')+button('gear','gear')+button('help','controls')+button('leave','lobby')+'</div>';return;
    }
    if(page==='result'){
      const won=run.state==='won';
      const stage=C.stages[run.stageIndex];
      const next=won&&run.stageIndex<C.stages.length-1;
      const metrics=[[t('missionTime'),clock(run.elapsed)],[t('rescues'),run.heals],[t('earned'),run.credits+' K'],[t('distance'),Math.floor(run.distance)+' m']];
      panel.innerHTML='<p class="kicker">'+localName(stage.title)+'</p><h2 id="panelTitle">'+t(won?'won':'lost')+'</h2><p>'+t(won?'afterWin':'afterLost')+'</p><div class="metrics">'+metrics.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div><div class="actions">'+(next?button('nextStage','nextStage','primary'):'')+button('start','again',next?'secondary':'primary')+button('leave','route')+'</div>';
    }
  }
  function clock(seconds){const n=Math.max(0,Math.ceil(seconds));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
  function hud(){
    if(!run)return;
    const stage=C.stages[run.stageIndex], percent=100*run.distance/run.finish;
    const sector=Math.min(2,Math.floor(percent*.03));
    if(sector!==leg){leg=sector;chapterTime=1.8;chapter();}
    $('routeProgress').value=percent;$('routePercent').textContent=Math.floor(percent)+'%';
    $('legName').textContent=localName(stage.legs[leg]);
    $('speedRead').textContent=Math.round(run.velocity*C.METRES_PER_PIXEL*3.6)+' km/h';
    $('overdrive').hidden=run.boost<=0;$('play').classList.toggle('boosting',run.boost>0);
    $('boostBar').value=run.boost/run.stats.boost;$('boostTime').textContent=run.boost.toFixed(1)+' s';
    $('runCoins').textContent=run.credits;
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
    if(act==='crew'||act==='gear'){tab=act;auxiliary('shop');return;}
    if(act==='tab'){tab=id;shop();return;}
    if(act==='help'){auxiliary('help');return;}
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
    if(['tile','beat','signal','vein'].includes(act)){run?.input(Number(id||0));paintPuzzle();return;}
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
  const jumpKeys=['Space','KeyW','ArrowUp','KeyZ'];
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(page==='puzzle'){
      const grid=panel.querySelector('.veins,.pipes,.signals');
      const arrows={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1,ArrowUp:-1,KeyW:-1,ArrowDown:1,KeyS:1};
      if(grid && Object.hasOwn(arrows,e.code)){
        e.preventDefault();
        const cols=run.puzzle.kind==='vein'?5:run.puzzle.kind==='circuit'?3:4;
        const step=arrows[e.code]*(['ArrowUp','KeyW','ArrowDown','KeyS'].includes(e.code)?cols:1);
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
    if(['KeyA','ArrowLeft','KeyD','ArrowRight'].includes(e.code)){e.preventDefault();walking.add(e.code);}
    if(['ArrowDown','KeyS'].includes(e.code)){e.preventDefault();run.drop();}
    if(jumpKeys.includes(e.code)){e.preventDefault();held.add(e.code);run.jump();}
    if(['ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();sprintButtons.add(e.code);}
    if(e.code==='KeyX'){e.preventDefault();run.dash();}
    if(['KeyE','Enter'].includes(e.code)){e.preventDefault();run.interact();}
    if(['KeyP','Escape'].includes(e.code)){e.preventDefault();pause();}
  });
  document.addEventListener('keyup',e=>{held.delete(e.code);walking.delete(e.code);sprintButtons.delete(e.code);});
  for(const target of [$('world'),document.querySelector('[data-act="jump"]')]){
    target.addEventListener('pointerdown',e=>{
      if(!run||run.state!=='running'||e.button!==0)return;
      e.preventDefault();held.add('ptr'+e.pointerId);target.setPointerCapture(e.pointerId);run.jump();
    });
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(ev,e=>held.delete('ptr'+e.pointerId));
  }
  for(const direction of ['left','right','sprint']){
    const buttons=direction==='sprint'?sprintButtons:walking;
    const target=document.querySelector('[data-act="'+direction+'"]');
    target.addEventListener('pointerdown',e=>{e.preventDefault();target.setPointerCapture(e.pointerId);buttons.add(direction);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(type,()=>buttons.delete(direction));
  }
  function suspend(){stopInput();if(run&&['running','puzzle'].includes(run.state))pause();}
  window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  window.addEventListener('pagehide',()=>{if(run)save();});
  let lastButtons=[];
  function pollPad(){
    let pad;try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);}catch(_){}
    if(!pad){stick=0;sprintButtons.delete('pad');held.delete('pad');lastButtons=[];return;}
    const buttons=pad.buttons.map(b=>b.pressed);
    const edges=buttons.map((v,i)=>v&&!lastButtons[i]);lastButtons=buttons;
    if(edges[9]&&run){if(page==='paused')resume();else if(!page||page==='puzzle')pause();return;}
    if(!page&&run?.state==='running'){
      const analog=pad.axes?.[0]||0, triggers=(pad.buttons[7]?.value||0)-(pad.buttons[6]?.value||0);stick=buttons[14]?-1:buttons[15]?1:Math.abs(triggers)>.1?triggers:Math.abs(analog)>.22?analog:0;
      if(buttons[5])sprintButtons.add('pad');else sprintButtons.delete('pad');
      if(edges[13])run.drop();
      if(edges[0])run.jump();
      if(buttons[0])held.add('pad');else held.delete('pad');
      if(edges[2])run.dash();if(edges[1])run.interact();return;
    }
    stick=0;held.delete('pad');
    const root=modal.open?modal:document.body;
    const choices=Array.from(root.querySelectorAll('button:not(:disabled)')).filter(b=>b.offsetWidth>0);
    if(!choices.length)return;
    let at=choices.indexOf(document.activeElement);
    const cols=page==='puzzle'?({vein:5,circuit:3}[run.puzzle.kind]||1):1;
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
  function frame(now){
    const elapsedFrame=Math.max(0,(now-(previous||now))/1000);
    const dt=Math.min(.05,elapsedFrame);previous=now;pollPad();
    if(run){
      if(['running','puzzle'].includes(run.state)){
        const right=['KeyD','ArrowRight','right'].some(k=>walking.has(k));
        const left=['KeyA','ArrowLeft','left'].some(k=>walking.has(k));
        run.move(Number(right)-Number(left)||stick,sprintButtons.size>0);
        if(run.state==='running'&&chapterTime>0){chapterTime-=dt;if(chapterTime<=0)$('chapter').hidden=true;}
        const travelling=run.state==='running';run.update(elapsedFrame,held.size>0);if(travelling)elapsed+=dt;messageTime=Math.max(0,messageTime-dt);
        if(!profile.muted){
          bassTick-=dt;if(bassTick<=0){bassTick=run.boost>0?.21:[.36,.29,.32,.26][run.stageIndex];
            const notes=[[55,82.41,110,82.41,65.41,98,130.81,98],[73.42,110,130.81,146.83,98,110,146.83,164.81],[65.41,98,146.83,130.81,73.42,98,110,130.81],[55,55,82.41,65.41,55,110,65.41,98]][run.stageIndex];
            beep(notes[bassStep++%8],.23,'triangle',.023);}
        }
      }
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
