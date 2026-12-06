(() => {
  'use strict';
  const C=NeonCore, scene=BlueScene, $=id=>document.getElementById(id);
  let storage;
  try { storage=window.localStorage; } catch (_) {}
  // Only the local server can switch on the team playtest, and only for a request carrying the secret key.
  const playtest = document.querySelector('meta[name="codeblue-playtest"]')?.content === '1';
  const saveKey = playtest ? C.KEY + '.playtest' : C.KEY;
  // A new boot of the local server means a fresh start: progress (Khrome, best distance, unlocks, tutorial) and the
  // wallet identity are cleared; language, sound and reduce-motion are kept. The playtest save is never reset.
  const bootId=document.querySelector('meta[name="codeblue-boot"]')?.content;
  if(bootId&&bootId!=='keep'&&!playtest&&storage){try{
    if(storage.getItem('codeblue.boot')!==bootId){
      const old=C.load(storage,saveKey).profile,fresh=C.freshProfile();fresh.lang=old.lang;fresh.muted=old.muted;fresh.reduced=old.reduced;
      fresh.musicVolume=old.musicVolume;fresh.effectsVolume=old.effectsVolume;
      for(const k of Object.keys(storage))if(k.startsWith('codeblue.deposit.')||k.startsWith('codeblue.buy.')||k==='codeblue.player.key')storage.removeItem(k);
      C.save(storage,fresh,saveKey);storage.setItem('codeblue.boot',bootId);
    }}catch(_){}}
  const loaded=C.load(storage, saveKey), profile=loaded.profile;
  // Highest score starts at 0 every time the game boots (except the playtest save).
  if(!playtest){profile.best=0;C.save(storage,profile,saveKey);}
  if (playtest) {
    profile.owned.map = C.stages.filter(stage => C.PRICES.map[stage.id] > 0).map(stage => stage.id);
    const outfits = C.SKINS.filter(skin => C.PRICES.skin[skin.id] > 0);
    profile.owned.skin = C.CHARACTERS.flatMap(crew => outfits.map(skin => crew.id + '.' + skin.id));
    profile.owned.ability = C.ABILITIES.map(a => a.id);
    for (const st of C.stages) profile.stageRuns[st.id] = Math.max(profile.stageRuns[st.id] || 0, C.UNLOCK_RUNS);
    if (!profile.ability) profile.ability = C.ABILITIES[0].id;
    document.title += ' · Playtest';
    document.querySelector('.brand').href = location.href;
  }
  const sound=createBlueAudio(profile,$('scoreMusic'));
  const t=key=>BlueText[key][profile.lang==='en'?1:0];
  const character=()=>C.CHARACTERS.find(c=>c.id===profile.selected);
  const costume=()=>profile.equipped[profile.selected]||'base';
  const name=c=>profile.lang==='ko'?c.ko:c.name;
  const modal=$('dialog'), panel=$('panel');
  let heartGainDue=0, livesShown=null, specialRechargePending=false, dashRechargePending=false, marketTab='maps', marketCrew=null, veinHold=false, swallowSpace=false, openOutfit=null, run=null, page='', tab='crew', message='', messageTime=0, elapsed=0, previous=0;
  let storageIssue=loaded.warning?'readFail':'', nextFootstep=0;
  const held=new Set(), walking=new Set(), sprintButtons=new Set();
  let stick=0, selectedStage=profile.stage, chapterTime=0, leg=0;
  const localName=pair=>pair[profile.lang==='en'?1:0];
  let receipt=null;
  const wallet=playtest ? null : playerWallet(storage,profile.wallet,(balance,bought=[])=>{
    profile.wallet=balance;
    for(const item of bought){const [kind,id]=item.split(':');
      if(kind==='map'&&C.PRICES.map[id]>0&&!C.owns(profile,'map',id))profile.owned.map.push(id);
      if(kind==='ability'&&C.PRICES.ability[id]>0&&!C.owns(profile,'ability',id))(profile.owned.ability=profile.owned.ability||[]).push(id);
      if(kind==='skin')for(const key of id.includes('.')?[id]:C.CHARACTERS.map(c=>c.id+'.'+id)){const [c,s]=key.split('.');if(C.PRICES.skin[s]>0&&!C.owns(profile,'skin',s,c))profile.owned.skin.push(key);}}
    save();$('credits').textContent=balance.toLocaleString();if(page==='market')render();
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
      b.style.setProperty('--band',i*100/3+'%');b.style.setProperty('--accent',stage.accent);b.style.setProperty('--focus',['77%','24%','66%','53%'][i]);
      const small=document.createElement('small');small.textContent=String(i+1).padStart(2,'0')+' / '+localName(stage.city);
      const strong=document.createElement('strong');strong.textContent=localName(stage.title);
      if(i===selectedStage){
        const mark=document.createElement('span');mark.className='current-district';mark.textContent=t('currentDistrict');b.append(mark);
      }
      if(!C.owns(profile,'map',stage.id)){b.classList.add('locked');const lock=document.createElement('em');lock.className='lock';lock.textContent='🔒 '+C.PRICES.map[stage.id].toLocaleString()+' Khrome';b.append(lock);}
      b.append(small,strong);return b;
    }));
    const stage=C.stages[selectedStage],num=String(selectedStage+1).padStart(2,'0');
    $('poster').style.setProperty('--band',selectedStage*100/3+'%');
    $('poster').style.setProperty('--focus',['77%','24%','66%','53%'][selectedStage]);
    $('location').textContent=localName(stage.title);$('stageNumber').textContent=num;
    $('mapName').textContent=num+'  '+localName(stage.title);
  }
  function chapter(){
    const stage=C.stages[run.stageIndex];
    $('chapterKicker').textContent=t('stage')+' 0'+(run.stageIndex+1)+' / 04  ·  '+localName(stage.city);
    $('chapterName').textContent=localName(leg===0?stage.title:stage.legs[leg]);
    $('chapter').hidden=true;
  }
  function save() { storageIssue=C.save(storage,profile,saveKey)?'':'badSave'; }
  const scoreGains={mixLobby:.70,mixDistrict:.90};
  function syncScore() {
    if(!run){sound.scene('menu',scoreGains.mixLobby);return;}
    if(run.state==='lost'||run.state==='won'){sound.scene(null,0);return;}
    const treating=run.state==='puzzle'||['intro','recovery','failed'].includes(page);
    const level=run.state==='paused' && !treating ? 0 : scoreGains.mixDistrict;
    sound.scene(C.stages[run.stageIndex].id,level,run.boost>0&&!treating?1.065:1);
  }
  // Browsers permit playback only after a user gesture.
  for(const type of ['pointerdown','keydown','click']){
    document.addEventListener(type,()=>sound.unlock(),{capture:true,passive:true});
  }
  // District dropdown on the main menu.
  // District picker: full-screen sideways row of big district cards over a blurred menu.
  const pickerOpen=()=>$('mapPicker').classList.contains('open');
  function mapMenu(open){const p=$('mapPicker');p.classList.toggle('open',open);p.setAttribute('aria-hidden',String(!open));$('poster').classList.toggle('picking',open);
    document.querySelector('.map-current')?.setAttribute('aria-expanded',String(open));
    if(open){$('mapHint').innerHTML='<span>'+caps('A D / ← →')+' '+t('pkBrowse')+'</span><span>'+caps('Space')+' '+t('pkChoose')+'</span><span>'+cap('Esc')+' '+t('pkBack')+'</span>';
      const cur=$('routeTabs').querySelector('[aria-pressed="true"]');cur?.focus({preventScroll:true});cur?.scrollIntoView({inline:'center',block:'nearest'});}
  }
  document.addEventListener('pointerdown',e=>{if(pickerOpen()&&(e.target===$('mapPicker')||e.target===$('routeTabs')||e.target.closest('.map-picker-head')))mapMenu(false);
    if(!$('controlsCard').hidden&&!e.target.closest('.controls-pop'))controlsMenu(false);});
  function controlsMenu(open){$('controlsCard').hidden=!open;const b=document.querySelector('.controls-toggle');b?.setAttribute('aria-expanded',String(open));}
  // Picker movement: one card per arrow press or wheel notch; the highlighted card always glides to the centre.
  function stepMap(k){const cards=[...$('routeTabs').querySelectorAll('button')];let i=cards.indexOf(document.activeElement);
    if(i<0)i=Math.max(0,cards.findIndex(b=>b.getAttribute('aria-pressed')==='true'));cards[Math.max(0,Math.min(cards.length-1,i+k))]?.focus({preventScroll:true});}
  let wheelLock=0;
  $('routeTabs').addEventListener('wheel',e=>{e.preventDefault();const d=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX;const now=performance.now();
    if(Math.abs(d)<4||now<wheelLock)return;wheelLock=now+280;stepMap(d>0?1:-1);},{passive:false});
  $('routeTabs').addEventListener('focusin',e=>e.target.closest('button')?.scrollIntoView({inline:'center',block:'nearest',behavior:profile.reduced?'auto':'smooth'}));
  // Dragging the scrollbar or swiping: whichever card settles in the middle becomes the highlighted one.
  $('routeTabs').addEventListener('scrollend',()=>{if(!pickerOpen())return;const track=$('routeTabs'),r0=track.getBoundingClientRect(),mid=r0.left+r0.width/2;
    let best=null,gap=Infinity;for(const b of track.querySelectorAll('button')){const r=b.getBoundingClientRect(),d=Math.abs(r.left+r.width/2-mid);if(d<gap){gap=d;best=b;}}
    if(best&&best!==document.activeElement)best.focus({preventScroll:true});});
  document.addEventListener('keydown',e=>{if(e.code!=='Escape')return;
    if(pickerOpen()){e.stopPropagation();mapMenu(false);document.querySelector('.map-current')?.focus();}
    else if(!$('controlsCard').hidden){e.stopPropagation();controlsMenu(false);document.querySelector('.controls-toggle')?.focus();}},true);
  // Menus: move focus to the nearest visible button in the pressed direction.
  function spatialFocus([dx,dy]){
    if(pickerOpen()){if(dx)stepMap(dx);return;}
    const root=pickerOpen()?$('routeTabs'):modal.open?modal:!$('death').hidden?$('death'):$('poster');
    const all=[...root.querySelectorAll('button:not([disabled]),a[href]')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&el.offsetParent!==null;});
    if(!all.length)return;
    const cur=document.activeElement;if(!all.includes(cur)){all[0].focus({preventScroll:false});return;}
    const a=cur.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;let best=null,score=Infinity;
    for(const el of all){if(el===cur)continue;const r=el.getBoundingClientRect(),x=r.left+r.width/2-ax,y=r.top+r.height/2-ay;
      const along=x*dx+y*dy,across=Math.abs(x*dy)+Math.abs(y*dx);if(along<=4)continue;const s=along+across*2.5;if(s<score){score=s;best=el;}}
    best?.focus({preventScroll:false});best?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }
  const navLock=on=>document.querySelectorAll('nav [data-act="crew"],nav [data-act="gear"]').forEach(b=>{b.disabled=on;});
  let deathTimer=0;
  // Death sequence: dim, heart breaks, ECG flatlines across the screen, FLATLINED, then stats (top left) and boxed options (bottom).
  function showDeath(){
    const d=$('death');
    const word=t('lost'),title=$('deathTitle');title.dataset.text=word;
    // Two halves of the word split along a jagged crack, plus the crack line itself.
    title.innerHTML='<span class="dt-inner"><span class="crack-a">'+word+'</span><span class="crack-b" aria-hidden="true">'+word+'</span>'
      +'<svg class="crack-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="0,49 16,55 31,47 47,58 62,44 78,52 100,46"/><polyline class="branch" points="47,58 52,70 49,78"/><polyline class="branch" points="62,44 66,33 71,29"/></svg></span>';
    title.className='death-title';
    if(!d.querySelector('.death-flash')){const f=document.createElement('i');f.className='death-flash';f.setAttribute('aria-hidden','true');$('deathTitle').before(f);}
    const metrics=[[t('missionTime'),clock(run.elapsed)],[t('rescues'),run.heals],[t('earned'),run.credits+' K'],[t('distance'),Math.floor(run.distance)+' m']];
    $('deathStats').innerHTML=metrics.map(([k,v])=>'<span>'+k+'</span><b>'+v+'</b>').join('');
    $('deathReplay').textContent=t('again');$('deathBase').textContent=t('route');
    d.classList.remove('ready');d.classList.toggle('instant',!!profile.reduced);d.hidden=false;
    deathFx();
    clearTimeout(deathTimer);deathTimer=setTimeout(()=>{d.classList.add('ready');$('deathReplay').focus({preventScroll:true});},profile.reduced?0:2300);
  }
  function hideDeath(){clearTimeout(deathTimer);stopDeathFx();$('death').hidden=true;}
  // FLATLINED effects: one strike (flash, jolt, crack) after the title lands, then rare random glitch bursts.
  let deathTimers=[];
  function stopDeathFx(){deathTimers.forEach(clearTimeout);deathTimers=[];}
  function deathFx(){
    stopDeathFx();const title=$('deathTitle'),flash=$('death').querySelector('.death-flash');
    const later=(ms,fn)=>deathTimers.push(setTimeout(fn,ms));
    if(profile.reduced){title.classList.add('cracked');return;}
    later(2250,()=>{title.classList.add('struck','cracked');flash?.classList.remove('strike','blip');void flash?.offsetWidth;flash?.classList.add('strike');sound.effect('fracture');});
    const burst=()=>{
      if($('death').hidden)return;
      const kind=['glitch-a','glitch-b','glitch-c'][Math.floor(Math.random()*3)];title.classList.add(kind);
      if(Math.random()<.25&&flash){flash.classList.remove('strike','blip');void flash.offsetWidth;flash.classList.add('blip');}
      later(170+Math.random()*230,()=>title.classList.remove(kind));
      later(1500+Math.random()*3000,burst);
    };
    later(3300+Math.random()*900,burst);
  }
  const button=(action,key,cls='secondary',other='')=>'<button class="'+cls+'" data-act="'+action+'" '+other+'>'+t(key)+'</button>';
  const heading=(key,section)=>'<p class="kicker">'+t(section)+'</p><h2 id="panelTitle">'+t(key)+'</h2>';
  function locale(){
    document.documentElement.lang=profile.lang;
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
    document.querySelectorAll('.lang').forEach(e=>{e.textContent=profile.lang==='ko'?'EN':'한국어';e.setAttribute('aria-label',t('lang'));});
    document.querySelector('.settings-gear')?.setAttribute('aria-label',t('settings'));
    const toggle=$('soundToggle'), soundAction=t(profile.muted?'soundOn':'soundOff');
    toggle.setAttribute('aria-label',soundAction);toggle.setAttribute('title',soundAction);
    toggle.setAttribute('aria-pressed',String(!profile.muted));
    $('close').setAttribute('aria-label',t('close'));syncPauseControl();
    $('dodge').title=t('dash')+' (D)';$('dodge').setAttribute('aria-label',$('dodge').title);
    $('world').setAttribute('aria-label',t('pitch'));
    $('play').classList.toggle('reduced-motion',profile.reduced);
    routeCards();lobby(); if(page) render(); hud();if(run)chapter();
  }
  function lobby(){
    $('credits').textContent=profile.wallet.toLocaleString();
    const icon=$('boltLegend').getContext('2d');icon.clearRect(0,0,42,32);icon.drawImage(scene.boostIcon,0,0,42,32);
    $('channel').textContent=storageIssue?t(storageIssue):run?localName(C.stages[run.stageIndex].title):t('board');
    $('channel').classList.toggle('storage',Boolean(storageIssue));
    scene.portrait($('crewIcon'),character());$('crewIconName').textContent=name(character());
    $('controlsCard').innerHTML=controlsCard();
    $('bestDist').textContent=fmtDist(profile.best||0);
    // Main menu ability button: the equipped ability's icon and name, or 'None equipped'.
    const eqAb=C.ABILITIES.find(a=>a.id===profile.ability),abBtn=document.querySelector('.ability-icon');
    if(abBtn){abBtn.classList.toggle('empty',!eqAb);$('menuAbIcon').src=eqAb?'assets/ab-icon-'+eqAb.id+'.png':'assets/ab-icon-rainline.png';$('menuAbName').textContent=eqAb?t('ab_'+eqAb.id):t('abNone');}
  }
  function positionResumeControl(){
    if(page!=='paused')return;
    const anchor=$('pauseAnchor').getBoundingClientRect();
    $('pause').style.left=anchor.left+'px';
    $('pause').style.top=anchor.top+'px';
  }
  function syncPauseControl(){
    const paused=page==='paused', control=$('pause');
    const parent=paused?modal:$('pauseAnchor');
    if(control.parentElement!==parent)parent.prepend(control);
    control.classList.toggle('resume-control',paused);
    control.setAttribute('aria-label',t(paused?'resume':'pause'));
    control.title=t(paused?'resume':'pause')+' (P)';
    if(paused)positionResumeControl();
    else {control.style.removeProperty('left');control.style.removeProperty('top');}
  }
  function open(pageName){
    stopInput();page=pageName;$('close').hidden=pageName==='puzzle'||pageName==='recovery';modal.classList.remove('bedside-care','critical');render();
    if(!modal.open)modal.showModal();
    syncPauseControl();
    const initial=panel.querySelector('[data-act="beat"],.pipe,.sig,.veins button,.primary,.tabs .active');
    initial?.focus({preventScroll:true});
  }
  function dismiss(){
    stopInput();page='';syncPauseControl();if(modal.open)modal.close();
  }
  function auxiliary(pageName){
    if(run)run.pause();
    open(pageName);
  }
  function close(){
    if(page==='tutDone'){resume();return;}
    if(page==='failed'){clearRecovery();resume();toast('retry');return;}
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
  let tut=null;
  const TUT_STEPS=[['jump','W / ↑','tJump'],['doubleJump','W / ↑','tDouble'],['slide','S / ↓','tSlide'],['pound','S / ↓','tPound'],['streetDrop','S S / ↓ ↓','tDrop'],['dash','D / →','tDash'],['healed','','tPatient']];
  function showTut(done){
    const box=$('tutorial');if(!tut){box.hidden=true;return;}
    box.hidden=false;box.classList.toggle('done',Boolean(done));
    if(tut.i>=TUT_STEPS.length){box.innerHTML='<b class="tut-done">'+t('tCongrats')+'</b><p class="tut-sub">'+t('tGetReady')+'</p>';return;}
    const [,keys,text]=TUT_STEPS[tut.i];
    box.innerHTML='<small>'+t('tutorial')+' '+(tut.i+1)+' / '+TUT_STEPS.length+'</small><div class="tut-row">'+(keys?caps(keys):'')+'<p>'+t(text)+'</p></div>'+(done?'<b class="tut-nice">'+t('tNice')+'</b>':'');
  }
  function tutorialEvent(key){
    if(!tut||!run?.tutorial||tut.busy)return;
    if(key==='patientLost'&&TUT_STEPS[tut.i]?.[0]==='healed'){run.tutorialPatient();return;}
    if(key!==TUT_STEPS[tut.i]?.[0])return;
    tut.busy=true;showTut(true);sound.effect('link');
    setTimeout(()=>{if(!tut)return;tut.busy=false;tut.i++;showTut();
      tut.spawn=0;const next=TUT_STEPS[tut.i]?.[0];
      if(next==='healed')run?.tutorialPatient();else if(next)run?.tutorialSpawn(next);
      if(tut.i>=TUT_STEPS.length){profile.tutorialDone=true;save();tut.phase='wait';tut.t=0;$('tutorial').hidden=true;}},900);
  }
  const TUTORIAL_SEED=20261205;
  // Runs from the frame loop on game time, so pausing also pauses it.
  function tutorialTick(dt){
    if(!tut||!run?.tutorial||run.state!=='running')return;
    tut.t+=dt;
    if(tut.phase==='steps'){const id=TUT_STEPS[tut.i]?.[0];tut.spawn+=dt;
      if(id&&id!=='healed'&&!tut.busy&&tut.spawn>5){tut.spawn=0;run.tutorialSpawn(id);}}
    // A couple of seconds after the save: pause with the "you're ready" window; its button starts the countdown.
    else if(tut.phase==='wait'&&tut.t>2){tut.phase='menu';run.pause();open('tutDone');}
    else if(tut.phase==='menu'){tut.phase='count';tut.t=0;}
    else if(tut.phase==='count'){
      const n=3-Math.floor(tut.t/.8),label=n>0?String(n):t('tGo'),box=$('countdown');
      if(box.dataset.v!==label){box.dataset.v=label;box.textContent=label;box.hidden=false;box.classList.toggle('go',n<=0);box.classList.remove('tick');void box.offsetWidth;box.classList.add('tick');sound.effect(n>0?'tick':'go');}
      // End of the tutorial: fade to black, swap to the real run underneath, fade back in.
      if(tut.t>=3.1&&!tut.swapping){tut.swapping=true;const play=$('play');play.classList.remove('fade-in');play.classList.add('fade-out');
        setTimeout(()=>{box.hidden=true;delete box.dataset.v;start();play.classList.remove('fade-out');void play.offsetWidth;play.classList.add('fade-in');setTimeout(()=>play.classList.remove('fade-in'),700);},420);}
    }
  }
  function startTutorial(){
    const keep=selectedStage;selectedStage=0;start(TUTORIAL_SEED);selectedStage=keep;
    receipt=null;run.startTutorial();tut={i:0,busy:false,phase:'steps',t:0,spawn:0};showTut();run.tutorialSpawn(TUT_STEPS[0][0]);
  }
  function start(seed){
    $('record').hidden=true;
    tut=null;$('tutorial').hidden=true;$('countdown').hidden=true;
    hideDeath();dismiss();receipt=wallet?crypto.randomUUID():null;specialRechargePending=false;dashRechargePending=false;livesShown=null;heartGainDue=0;previous=performance.now();nextFootstep=75;sound.unlock();message='';messageTime=0;run=new C.Run(profile,seed?C.seeded(seed):Math.random,event,selectedStage);leg=0;chapterTime=2.0;chapter();$('routes').hidden=true;mapMenu(false);controlsMenu(false);toast('launchHint');
    // From the menu: UI fades out, the game view fades in over the district art, then the HUD fades in.
    const fromMenu=!$('poster').hidden&&!profile.reduced,poster=$('poster'),play=$('play');
    if(fromMenu){poster.classList.add('leaving');play.hidden=false;play.classList.add('entering');
      clearTimeout(start.fade);start.fade=setTimeout(()=>{poster.hidden=true;poster.classList.remove('leaving');play.classList.remove('entering');},1300);}
    else{poster.hidden=true;poster.classList.remove('leaving');play.hidden=false;}
    if(!profile.reduced)run.beginIntro();
    $('play').classList.toggle('reduced-motion',profile.reduced);
    resize();document.activeElement?.blur?.();navLock(true);
    hud();lobby();sound.effect('dispatch');$('pause').focus({preventScroll:true});
  }
  function home(){
    tut=null;$('tutorial').hidden=true;$('countdown').hidden=true;
    if(run)save();
    hideDeath();dismiss();run=null;selectedStage=profile.stage;$('routes').hidden=false;routeCards();$('poster').hidden=false;$('play').hidden=true;navLock(false);
    lobby();$('start').focus({preventScroll:true});
  }
  function pause(){
    if(!run||!['running','puzzle','doorMiss'].includes(run.state))return;
    run.pause();open('paused');
  }
  function resume(){
    if(!run||run.state!=='paused')return;
    previous=performance.now();run.resume();if(run.state==='puzzle')open('puzzle');else dismiss();hud();
  }
  function toast(key){message=key;messageTime=2.1;}
  const eventCues={
    doubleJump:'double',dash:'dash',slide:'slide',land:'land',fragile:'fragile',platformDrop:'drop',streetDrop:'drop',
    pound:'pound',poundLand:'slam',stagger:'impact',shotHit:'shot-hit',incident:'incident',coin:'coin',boost:'boost',
    warning:'warning',shot:'shot',doorSlow:'door-slow',netRun:'net-in',netRunEnd:'net-out',puzzle:'triage',
    beat:'beat',step:'step',veinLinked:'link',bump:'bump',miss:'wrong',wrong:'wrong',retry:'retry',
    healed:'healed',lifeUp:'life',criticalLost:'patient-lost',lightLost:'patient-lost',patientLost:'patient-lost',
    ability:'boost',parry:'link',warped:'net-in',bomb:'slam',
    vaultClear:'healed',vaultLost:'retry',lost:'flatline',won:'healed'
  };
  const turnCues={blood:'valve',energy:'module',wave:'wave'};
  function playEventSound(key){
    if(key==='jump'){if(run?.airJump)sound.effect('jump');return;}
    if(key==='turn'){sound.effect(turnCues[run?.puzzle?.kind]||'turn');return;}
    if(eventCues[key])sound.effect(eventCues[key]);
  }
  function event(key,cause){
    tutorialEvent(key);
    if(key==='lost' && cause)playEventSound(cause);
    playEventSound(key);
    switch(key){
      case 'save': save();lobby();return;
      case 'puzzle':save();openPuzzle();return;
      case 'won':case 'lost':navLock(false);if(key==='lost'){if(run.newBest&&!profile.reduced)showRecord(showDeath);else showDeath();}else open('result');return;
      case 'healed':case 'lifeUp':case 'vaultClear':
        recordKhrome();if(key==='vaultClear'){dismiss();toast(key);}else showRecovery(key==='lifeUp');break;
      case 'retry':if(page==='puzzle'){showFailed();break;}
      case 'vaultLost':case 'criticalLost':case 'lightLost':case 'patientLost':
        dismiss();toast(key);break;
      case 'incident':case 'stagger':case 'shotHit':toast(key);break;
      case 'bump':wrongFeedback(true);break;
      case 'coin':
        recordKhrome();
        if(!profile.reduced)$('runCoins').animate([{transform:'scale(1.3)',color:'#fff'},{transform:'scale(1)',color:'#ffe3a1'}],{duration:170});
        break;
      case 'miss':wrongFeedback(true);break;
      case 'boost':toast('boost');break;
    }
  }
  function shop(){
    let content='';
    const choice = (act, id, label, active) =>
      '<button class="shop-buy" data-act="'+act+'" data-id="'+id+'" aria-pressed="'+active+'">'+label+'</button>';
    if(tab==='crew'){
      const on=C.CHARACTERS.find(c=>c.id===profile.selected)||C.CHARACTERS[0],worn=profile.equipped[on.id]||'base';
      content=C.CHARACTERS.map(c=>{const active=c.id===on.id;
        return '<button class="crew-card'+(active?' chosen':'')+'" data-act="select" data-id="'+c.id+'" aria-pressed="'+active+'" style="--crew:'+c.color+'">'+(active?'<span class="duty">'+t('onDuty')+'</span>':'')
          +'<canvas data-body="'+c.id+'" width="170" height="180"></canvas><b>'+name(c)+'</b><small>'+t(profile.equipped[c.id]||'base')+'</small></button>';
      }).join('');
      content+='<section class="crew-outfits" style="--crew:'+on.color+'"><h3>'+name(on)+' · '+t('outfits')+'</h3><div class="outfit-wheel" aria-label="'+t('outfits')+'">'+C.SKINS.map(s=>{const own=C.owns(profile,'skin',s.id,on.id);
        return '<button data-act="wear" data-id="'+on.id+':'+s.id+'" aria-pressed="'+(worn===s.id)+'"'+(own?'':' class="locked"')+'><canvas data-wear="'+on.id+':'+s.id+'" width="110" height="110"></canvas>'+t(s.id)+(own?'':'<small class="lock">🔒 '+C.PRICES.skin[s.id].toLocaleString()+'</small>')+'</button>';}).join('')+'</div></section>';
    }
    if(tab==='gear')content=C.UPGRADES.map(u=>{
      const lv=profile.upgrades[u.id];
      const levels=Array.from({length:u.max+1},(_,n)=>'<button data-act="level" data-id="'+u.id+'" data-level="'+n+'" aria-pressed="'+(n===lv)+'" aria-label="'+t(u.id)+' · '+t('cap')+' '+n+'">'+n+'</button>').join('');
      return '<article class="entry"><span class="tag">'+t('cap')+' '+lv+' / '+u.max+'</span><h3>'+t(u.id)+'</h3><p>'+t(u.id+'Info')+'</p><div class="levels">'+levels+'</div></article>';
    }).join('');
    panel.innerHTML=heading(tab==='crew'?'roster':tab==='gear'?'gear':'outfits','standby')+'<div class="grid">'+content+'</div>'+(tab==='gear'&&run?.state==='paused'?'<p>'+t('next')+'</p>':'');
    panel.querySelectorAll('[data-face]').forEach(can=>scene.portrait(can,C.CHARACTERS.find(c=>c.id===can.dataset.face)));
    // New team sprites for the crew cards and the outfit row.
    panel.querySelectorAll('[data-body]').forEach(can=>window.BlueRunner?.card(can,can.dataset.body,profile.equipped[can.dataset.body]||'base'));
    panel.querySelectorAll('[data-wear]').forEach(can=>{const [cid,sid]=can.dataset.wear.split(':');window.BlueRunner?.card(can,cid,sid);});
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
    else if(q.kind==='circuit')game='<div class="endpoint"><span class="chip in">⚡ '+t('pzIn')+' →</span></div><div class="pipes">'+q.tiles.map((_,i)=>'<button class="pipe" data-act="tile" data-id="'+i+'" aria-label="'+t('tile')+' '+(i+1)+'"><canvas width="60" height="60"></canvas></button>').join('')+'</div><div class="endpoint end"><span class="chip out">→ '+t('pzOut')+'</span></div>';
    else if(q.kind==='blood')game='<div class="bloodflow"><div class="pump"><span>'+t('pzPump')+'</span><b>100%</b></div>'+'<div class="flow-pipes"><i class="trunk"></i><i class="bar"></i>'+[0,1,2].map(i=>'<i class="drop" data-p="'+i+'"><b class="valve-dot"></b></i>').join('')+'</div>'+'<div class="organs">'+['pzBrain','pzHeart','pzLungs'].map(o=>'<div class="organ"><b>'+t(o)+'</b><strong></strong><em class="organ-target"></em></div>').join('')+'</div>'+'<div class="valves">'+['pzBrain','pzHeart','pzLungs'].map((o,i)=>'<div class="valve-row"><div><b>'+t(o)+' '+t('pzValve')+'</b><small></small></div><span><button data-act="valve" data-id="'+(i*2)+'" aria-label="−">−</button><em></em><button data-act="valve" data-id="'+(i*2+1)+'" aria-label="+">+</button></span></div>').join('')+'</div></div>';
    else if(q.kind==='energy')game='<div class="energy-top"><span>'+t('pzTotal')+'</span><b>'+q.energy.cur.reduce((a,b)=>a+b,0)+' EU</b></div><div class="modules">'+['pzNeural','pzHeartImplant','pzMotor','pzSensory'].map((m,i)=>'<button class="module" data-act="module" data-id="'+i+'">'+implantIcon[i]+'<b>'+t(m)+'</b><i class="cell"><i></i><u></u><strong></strong></i><small></small><em></em></button>').join('')+'</div>'+'<div class="energy-foot"><span>'+t('pzPer')+'</span><span id="energyMoves"></span></div><p class="energy-hint" id="energyHint"></p>';
    else if(q.kind==='wave')game='<canvas id="waveScope" width="480" height="150"></canvas><div class="wave-sliders">'+['pzAmplitude','pzFrequency','pzPhase'].map((k,i)=>'<div class="wave-row"><b>'+t(k)+'</b><button data-act="wave" data-id="'+(i*2)+'" aria-label="−">−</button><i class="meter"><i></i></i><button data-act="wave" data-id="'+(i*2+1)+'" aria-label="+">+</button></div>').join('')+'</div>';
    else if(q.kind==='maze')game='<div class="maze-top"><span class="tag" id="mazeMoves"></span></div><div class="maze" style="--n:'+q.maze.size+'">'+Array.from({length:q.maze.size**2},(_,i)=>'<i data-cell="'+i+'"></i>').join('')+'</div>'
      +'<div class="maze-pad">'+[['↑',0],['←',3],['↓',2],['→',1]].map(([s,d])=>'<button data-act="maze" data-id="'+d+'" aria-label="'+s+'">'+s+'</button>').join('')+'</div>';
    else if(q.kind==='vein')game='<div class="veins" style="--n:'+q.veins.size+'">'+Array.from({length:q.veins.size**2},(_,i)=>'<button data-act="vein" data-id="'+i+'"></button>').join('')+'</div>';
    else game='<div class="signals">'+symbols.map((s,i)=>'<button class="sig" data-act="signal" data-id="'+i+'">'+s+'<small>'+(i+1)+'</small></button>').join('')+'</div><span class="sequence-line" id="sequenceStatus"></span>';
    panel.innerHTML=heading(title,q.vault?'bonus':'treatment')+'<p>'+t(guide)+'</p><div class="careTop"><span>'+t(q.vault?'bonus':'pzTreatTime')+'</span><span id="seconds"></span></div><div class="timer"><i id="clock"></i></div>'+game;
    // Team puzzle UI: bedside card with the patient on the left, our puzzle on the right.
    const pt=run.patient;
    if(pt&&!q.vault){panel.innerHTML='<div class=\"bedside-layout\">'+bedside(pt.person||0,pt.heavy?'heavy':'light')+'<div class=\"instruments\">'+panel.innerHTML+'</div></div>';paintBedside(pt.person||0,0);}
    modal.classList.toggle('bedside-care',Boolean(pt&&!q.vault));modal.classList.toggle('critical',Boolean(pt?.heavy));
    if(q.kind==='pulse'){
      const g=$('ecg').getContext('2d');g.strokeStyle='#c1dfff';g.lineWidth=2.4;g.shadowColor='#65adff';g.shadowBlur=8;g.lineJoin='round';g.beginPath();g.moveTo(0,54);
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
      g.strokeStyle=on?'#203d30':'#2a1d26';g.lineWidth=16;route();
      g.save();if(on){g.shadowColor='#89e8aa';g.shadowBlur=8;}g.strokeStyle=on?'#89e8aa':'#8a4b58';g.lineWidth=7;route();g.restore();
      can.parentElement.classList.toggle('on',on);
    });
  }
  function paintPuzzle(q=run?.puzzle,final=false){
    if(!q||(page!=='puzzle'&&!final))return;
    if(!final){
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
    // The selected valve's organ card and pipe light up with its row, and every organ shows its target clearly.
    panel.querySelectorAll('.organ').forEach((el,i)=>{el.classList.toggle('ok',b.cur[i]===b.req[i]);el.classList.toggle('sel',b.sel===i);el.querySelector('strong').textContent=b.cur[i]+'%';el.querySelector('.organ-target').textContent=t('pzTargetCap')+' '+b.req[i]+'%';});
    panel.querySelectorAll('.flow-pipes .drop').forEach((el,i)=>{el.classList.toggle('ok',b.cur[i]===b.req[i]);el.classList.toggle('sel',b.sel===i);});
    panel.querySelector('.flow-pipes')?.classList.toggle('solved',b.cur.every((c,i)=>c===b.req[i]));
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
    panel.innerHTML=heading(kind,'pzNew')+'<p>'+t(guide)+'</p><div class="card-sub">'+t('controls')+'</div>'+keyRows(PUZZLE_KEYS[kind]||[])+'<div class="actions"><button class="primary" data-act="introGo">'+t('pzStart')+'</button></div>';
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
  // Keycaps: one look for keys everywhere (menu box, Controls page, puzzle cards).
  // "A / B" = alternatives; "WASD" and "ARROWS" draw a key cluster; "W S" = several keys; "MOUSE" = mouse icon.
  const MOUSE='<svg viewBox="0 0 16 22" aria-hidden="true"><rect x="2" y="1.5" width="12" height="19" rx="6"/><path d="M8 1.5v7M2 8.5h12"/></svg>';
  function cap(k){return '<kbd class="'+(k==='Space'?'wide':k==='MOUSE'?'mouse':'')+'">'+(k==='MOUSE'?MOUSE:k==='Space'?t('kSpace'):k)+'</kbd>';}
  function cluster(keys){return '<span class="cluster"><span>'+cap(keys[0])+'</span><span>'+keys.slice(1).map(cap).join('')+'</span></span>';}
  function caps(spec){
    return '<span class="caps">'+spec.split(' / ').map(alt=>alt==='WASD'?cluster(['W','A','S','D']):alt==='ARROWS'?cluster(['↑','←','↓','→']):alt.split(' ').map(cap).join('')).join('<i class="or">/</i>')+'</span>';
  }
  const RUN_KEYS=[['W / ↑','cJump'],['S / ↓','cSlide'],['S S / ↓ ↓','cDrop'],['D / →','cDash'],['E','cAbility'],['Space','cInteract']];
  const PUZZLE_KEYS={pulse:[['Space','pkBeat'],['MOUSE','pkClick']],circuit:[['WASD / ARROWS','pkChooseTile'],['Space','pkRotate'],['MOUSE','pkClick']],
    vein:[['WASD / ARROWS','pkMove'],['Space','pkHoldDraw'],['MOUSE','pkDrag']],maze:[['WASD / ARROWS','pkSignal']],
    blood:[['W S / ↑ ↓','pkValve'],['A D / ← →','pkFlow']],energy:[['WASD / ARROWS','pkModule'],['Space','pkTransfer']],
    wave:[['W S / ↑ ↓','pkWaveSlider'],['A D / ← →','pkWaveAdjust'],['MOUSE','pkClick']]};
  function keyRows(rows){return '<dl class="keyrows">'+rows.map(([k,d])=>'<dt>'+caps(k)+'</dt><dd>'+t(d)+'</dd>').join('')+'</dl>';}
  function controlsCard(){
    return '<h3>'+t('controls')+'</h3>'+keyRows(RUN_KEYS)+'<div class="card-sub">'+t('cPuzzles')+'</div>'+keyRows([['WASD / ARROWS','cPuzzleMove'],['Space','cPuzzleOk']])+'<p class="card-note">'+t('cPuzzleNote')+'</p>';
  }
  function showRecharge(control,label){
    control.querySelector('.charge-label')?.remove();
    control.classList.remove('recharged');
    void control.offsetWidth;
    control.classList.add('recharged');
    const pop=document.createElement('span');
    pop.className='charge-label';
    pop.textContent=label;
    pop.setAttribute('aria-hidden','true');
    control.append(pop);
    setTimeout(()=>{
      if(pop.parentNode===control){pop.remove();control.classList.remove('recharged');}
    },900);
  }
  // Wrong input in a puzzle: the puzzle area shakes with a red edge; the patient flinches and flashes red.
  function wrongFeedback(timeLost){
    if(page!=='puzzle')return;
    const secs=$('seconds');if(timeLost&&secs&&!profile.reduced){const pop=document.createElement('span');pop.className='time-pop';pop.textContent='−1 s';secs.parentElement.style.position='relative';secs.parentElement.append(pop);setTimeout(()=>pop.remove(),900);}
    for(const el of [panel.querySelector('.instruments'),panel.querySelector('.bedside')]){if(!el)continue;el.classList.remove('wrong');void el.offsetWidth;el.classList.add('wrong');}
    clearTimeout(wrongFeedback.timer);wrongFeedback.timer=setTimeout(()=>panel.querySelectorAll('.wrong').forEach(el=>el.classList.remove('wrong')),520);
  }
  // Failed treatment: the puzzle stays visible with a red FAILED stamp and a flinching patient, then the run resumes.
  function showFailed(){
    const tools=panel.querySelector('.instruments');
    if(!run||!tools){dismiss();toast('retry');return;}
    run.pause();clearRecovery();stopInput();page='failed';
    tools.classList.add('failed');tools.querySelectorAll('button').forEach(b=>b.disabled=true);
    tools.insertAdjacentHTML('beforeend','<div class="fail-stamp" role="status"><b>'+t('pzFailed')+' ✕</b><span>'+t('pzRetryHint')+'</span></div>');
    const bed=panel.querySelector('.bedside');if(bed){bed.classList.remove('wrong');void bed.offsetWidth;bed.classList.add('wrong','failed');}
    recoveryTimers.push(setTimeout(()=>{if(page==='failed'){resume();toast('retry');}},profile.reduced?800:1300));
  }
  // A heart lost (obstacle, shot, patient death): a red -1 heart pops out of the HUD hearts, which shake red.
  // Heart gained: a purple heart with +1 pops up beside the runner with a quick purple flash, then floats up and fades.
  function heartGain(n){
    const can=$('world'),p=run.player,pop=document.createElement('span');pop.className='heart-gain';pop.setAttribute('aria-hidden','true');
    pop.innerHTML='<i></i><b>♥</b> +'+n;pop.style.left=((p.x+34)/can.width*100)+'%';pop.style.top=((p.y-70)/can.height*100)+'%';
    $('play').append(pop);setTimeout(()=>pop.remove(),1300);
  }
  function heartLoss(n){
    const hearts=$('hearts');hearts.classList.remove('lost');void hearts.offsetWidth;hearts.classList.add('lost');
    if(profile.reduced)return;
    const pop=document.createElement('span');pop.className='heart-pop';pop.textContent='−'+n+' ♥';pop.setAttribute('aria-hidden','true');
    pop.style.left=(hearts.offsetLeft+hearts.offsetWidth/2)+'px';pop.style.top=(hearts.offsetTop+hearts.offsetHeight)+'px';
    hearts.closest('.hud').append(pop);setTimeout(()=>pop.remove(),1100);
  }
  // Distances: metres under 1 km, then kilometres with two decimals.
  function fmtDist(m){m=Math.max(0,Math.floor(m||0));return m<1000?m+' m':(m/1000).toFixed(2)+' km';}
  // New best distance on death: a counter races from 0 to the distance, slams down with a screen-wide
  // blue/red/purple glitch burst, shows NEW HIGHEST SCORE, then hands over to the FLATLINED screen.
  function showRecord(done){
    const box=$('record'),num=$('recordNum'),tag=$('recordTag'),target=Math.floor(run.distance),t0=performance.now(),dur=1400;
    box.hidden=false;box.className='record';tag.hidden=true;num.textContent=fmtDist(0);
    const step=now=>{const k=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-k,3),j=k*5;
      num.textContent=fmtDist(Math.round(target*e));num.style.transform='translate('+((Math.random()-.5)*j)+'px,'+((Math.random()-.5)*j)+'px)';
      if(k<1)requestAnimationFrame(step);else slam();};
    requestAnimationFrame(step);
    function slam(){
      num.style.transform='';num.textContent=fmtDist(target);box.classList.add('slam');$('play').classList.add('slam');
      sound.effect('fracture');
      // Impact frame: the number inverts for a split second under a very short, dim full-screen white flash,
      // and glitch streaks shoot out sideways from the number to the left and right edges.
      box.classList.add('impact');setTimeout(()=>box.classList.remove('impact'),90);
      const flash=document.createElement('i');flash.className='impact-flash';$('play').append(flash);setTimeout(()=>flash.remove(),260);
      const streaks=document.createElement('div');streaks.className='streaks';
      const cols=['#6f8cff','#ff5a6e','#a86bff'];
      streaks.innerHTML=Array.from({length:12},(_,i)=>'<i style="--y:'+((Math.random()-.5)*110).toFixed(0)+'px;--h:'+(1+Math.random()*Math.random()*7).toFixed(1)+'px;--c:'+cols[i%3]+';--d:'+(Math.random()*.08).toFixed(2)+'s;--x:'+((Math.random()-.5)*40).toFixed(0)+'px"></i>').join('');
      box.append(streaks);setTimeout(()=>streaks.remove(),900);
      setTimeout(()=>{tag.hidden=false;},160);
      setTimeout(()=>{$('play').classList.remove('slam');box.classList.add('out');setTimeout(()=>{box.hidden=true;done();},320);},1800);
    }
  }
  // Abilities screen (its own menu): equip one owned ability; locked ones say how to get them and open the Market.
  function abilityCards(){
    return '<div class="ability-row">'+C.ABILITIES.map((ab,i)=>{
        const st=C.stages[i],own=C.owns(profile,'ability',ab.id),eq=profile.ability===ab.id,open=C.abilityUnlocked(profile,ab.id),runs=Math.min(C.UNLOCK_RUNS,profile.stageRuns?.[ab.id]||0);
        const note=own?(eq?t('abEquipped'):t('abEquip')):open?t('abBuyHint'):'🔒 '+t('abPlay')+' '+localName(st.title)+' '+runs+' / '+C.UNLOCK_RUNS;
        return '<button class="ability-card'+(own?'':' locked')+'" data-act="'+(own?'equipAbility':'abilityShop')+'" data-id="'+ab.id+'" aria-pressed="'+eq+'" style="--ab:'+st.accent+'">'
          +'<img class="ab-icon" src="assets/ab-icon-'+ab.id+'.png" alt=""><b>'+t('ab_'+ab.id)+'</b><small>E · '+ab.cooldown+' s</small><em>'+note+'</em></button>';}).join('')+'</div>';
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
      el.style.setProperty('--vessel',['#ff898f','#80caff','#ffacd9','#b9a0ff'][colour]||'transparent');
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
      const expanded=panel.querySelector('.sound-levels')?.open || false;
      const volumeRow=(key,label)=>{
        const n=Math.round(profile[key]*100);
        return '<dt><label for="'+key+'">'+t(label)+'</label></dt><dd class="volume-control"><input type="range" id="'+key+'" data-volume="'+key+'" min="0" max="100" value="'+n+'" aria-valuetext="'+n+' / 100"><output for="'+key+'">'+n+' / 100</output></dd>';
      };
      const levelRow=(id,label)=>'<div><dt>'+label+'</dt><dd data-mix="'+id+'"></dd></div>';
      const districtRows=C.stages.map(stage=>levelRow('mixDistrict',localName(stage.title))).join('');
      const musicRows=levelRow('mixLobby',t('mixLobby'))+districtRows+levelRow('mixDistrict',t('mixCare'));
      const effectRows=Object.keys(sound.effectGains).map(k=>levelRow(k,localName(BlueCueNames[k]))).join('');
      const creatorRows=[
        ['Junayd Ismail','roleJunayd'],
        ['Chaerim Kwak','roleChaerim'],
        ['Rhea','roleRhea'],
        ['Giles Aguguesi','roleGiles'],
      ].map(([name,role])=>'<dt>'+name+'</dt><dd>'+t(role)+'</dd>').join('');
      const creators='<section aria-labelledby="creatorCredits"><h3 id="creatorCredits">'+t('creators')+'</h3><dl class="guide">'+creatorRows+'</dl></section>';
      const musicCredits='<section aria-labelledby="musicCredits"><h3 id="musicCredits">'+t('musicCredits')+'</h3><p>'+t('scoreCredit')+'</p><p><a href="https://davidkbd.itch.io/code-injection-dark-techno-music-pack" target="_blank" rel="noopener">Code Injection Dark Techno Music Pack</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></p></section>';
      const breakdown='<details class="sound-levels"'+(expanded?' open':'')+'><summary>'+t('mixBreakdown')+'</summary><p>'+t('mixHint')+'</p><h3>'+t('musicLevel')+'</h3><dl>'+musicRows+'</dl><h3>'+t('effectsLevel')+'</h3><dl>'+effectRows+'</dl></details>';
      panel.innerHTML=heading('settings','standby')+'<dl class="guide settings"><dt>'+t('language')+'</dt><dd><div class="actions">'+langBtn('en','English')+langBtn('ko','한국어')+'</div></dd><dt>'+t('soundLabel')+'</dt><dd><div class="actions"><button class="secondary" data-act="sound" aria-pressed="'+(!profile.muted)+'">'+t(profile.muted?'soundOn':'soundOff')+'</button></div></dd>'+volumeRow('musicVolume','musicLevel')+volumeRow('effectsVolume','effectsLevel')+'</dl>'+breakdown+creators+musicCredits; refreshMixReadouts();return;
    }
    if(page==='tutDone'){
      modal.classList.add('bedside-care');
      panel.innerHTML='<div class="bedside-layout tut-finish">'+bedside(0,'stable')+'<div class="instruments"><p class="kicker">'+t('tutorial')+'</p><h2 id="panelTitle">'+t('tReadyTitle')+'</h2><p>'+t('tReadyBody')+'</p><div class="actions"><button class="primary" data-act="tutGo">'+t('tStartShift')+'</button></div></div></div>';
      paintBedside(0,3);return;}
    if(page==='abilities'){panel.innerHTML=heading('cAbility','standby')+'<p class="card-note">'+t('abScreenNote')+'</p>'+abilityCards();return;}
    if(page==='market'){
      const coin='<i class="coin-glyph" aria-hidden="true"></i>';
      const crew=marketCrew||profile.selected;
      const item=(kind,id,name,art)=>{const price=C.PRICES[kind][id],own=C.owns(profile,kind,id,crew),afford=profile.wallet>=price;
        return '<article class="m-item '+(own?'owned':afford?'afford':'locked')+'">'+art+'<b>'+name+'</b>'+(own?'<span class="m-owned">'+t(price?'mkOwned':'mkFree')+'</span>'
          :'<button class="primary m-buy" data-act="buy" data-id="'+kind+':'+(kind==='skin'?crew+'.'+id:id)+'"'+(afford?'':' aria-disabled="true"')+'>'+coin+price.toLocaleString()+'</button>'+(afford?'':'<small class="m-need">'+(price-profile.wallet).toLocaleString()+' '+t('mkNeed')+'</small>'))+'</article>';};
      panel.innerHTML=heading('market','standby')+'<div class="m-balance">'+coin+'<b>'+profile.wallet.toLocaleString()+'</b><small>Khrome</small></div>'
        +'<div class="m-tabs" role="tablist">'+[['maps','mkMaps'],['skins','mkOutfits'],['abilities','mkAbilities']].map(([k,l])=>'<button role="tab" data-act="mtab" data-id="'+k+'" aria-selected="'+(marketTab===k)+'">'+t(l)+'</button>').join('')+'</div>'
        +(marketTab==='abilities'?'<p class="card-note">'+t('abIntro')+'</p><div class="m-grid maps">'+C.ABILITIES.map((a,i)=>{
            const st=C.stages[i],price=C.PRICES.ability[a.id],own=C.owns(profile,'ability',a.id),open=C.abilityUnlocked(profile,a.id),runs=Math.min(C.UNLOCK_RUNS,profile.stageRuns?.[a.id]||0),eq=profile.ability===a.id;
            const state=own?(eq?'<span class="m-owned">'+t('abEquipped')+'</span>':'<button class="secondary m-equip" data-act="equipAbility" data-id="'+a.id+'">'+t('abEquip')+'</button>')
              :!open?'<small class="m-need">🔒 '+t('abPlay')+' '+localName(st.title)+' '+runs+' / '+C.UNLOCK_RUNS+'</small>'
              :'<button class="primary m-buy" data-act="buy" data-id="ability:'+a.id+'"'+(profile.wallet>=price?'':' aria-disabled="true"')+'><i class="coin-glyph" aria-hidden="true"></i>'+price.toLocaleString()+'</button>';
            return '<article class="m-item '+(own?'owned':open?'afford':'locked')+'"><img class="m-abicon" src="assets/ab-icon-'+a.id+'.png" alt=""><b>'+t('ab_'+a.id)+'</b><small class="m-need">'+t('abDesc_'+a.id)+' · '+t('abCooldown')+' '+a.cooldown+' s</small>'+state+'</article>';}).join('')+'</div>'
        :marketTab==='maps'?'<div class="m-grid maps">'+C.stages.map((st,i)=>item('map',st.id,localName(st.title),'<i class="m-art" style="--band:'+i*100/3+'%;--focus:'+['77%','24%','66%','53%'][i]+';--accent:'+st.accent+'"></i>')).join('')+'</div>'
        :'<div class="m-crew" role="tablist">'+C.CHARACTERS.map(c=>'<button role="tab" data-act="mcrew" data-id="'+c.id+'" aria-selected="'+(crew===c.id)+'"><canvas data-mface="'+c.id+'" width="44" height="46"></canvas>'+name(c)+'</button>').join('')+'</div>'
          +'<div class="m-grid skins">'+C.SKINS.map(sk=>item('skin',sk.id,t(sk.id),'<canvas class="m-fig" data-mk="'+sk.id+'" width="132" height="132"></canvas>')).join('')+'</div>')
        +'<p class="m-msg" id="marketMsg" role="status"></p>';
      panel.querySelectorAll('[data-mk]').forEach(can=>window.BlueRunner?.card(can,crew,can.dataset.mk));
      panel.querySelectorAll('[data-mface]').forEach(can=>window.BlueRunner?.portrait(can,can.dataset.mface));
      return;}
    if(page==='help'){
      panel.innerHTML=heading('controls','standby')+keyRows([['W / ↑','help1'],['S / ↓','downHelp'],['S S / ↓ ↓','helpDrop'],['D / →','walkHelp'],['E','helpAbility'],['Space','help3']])+'<div class="card-sub">'+t('cPuzzles')+'</div>'+keyRows([['WASD / ARROWS','helpPuzzle'],['Space','helpVein']])+'<p class="card-note">'+t('cPuzzleNote')+'</p><p>'+t('rules')+'</p><p>'+t('padGuide')+'</p>';return;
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
    const net=run.netRun, entry=$('netPop');
    const entering=net && C.NET_TRIAL_SECONDS-net.left<3;
    if(entering && (entry.hidden || entry.lang!==profile.lang || !entry.classList.contains(net.kind))){
      entry.lang=profile.lang;
      entry.className='net-pop '+net.kind;
      $('netPopName').textContent=t(net.kind==='red'?'netRed':'netBlue');
      $('netPopKhrome').textContent='×'+net.khrome;
      $('netPopSpeed').textContent=t('netSpeed')+' +'+Math.round((net.speed-1)*100)+'%';
    }
    entry.hidden=!entering;
    const dash=$('dodge'), dashReady=run.cooldown<=0&&run.stun<=0&&!run.abilitiesLocked;
    if(run.cooldown>0)dashRechargePending=true;
    if(dashRechargePending&&dashReady&&run.state==='running'){
      showRecharge(dash,t('dashReady'));dashRechargePending=false;
    }
    dash.classList.toggle('ready',dashReady);
    dash.classList.toggle('locked',run.abilitiesLocked);
    dash.disabled=!dashReady||run.state!=='running';
    $('dodgeFill').style.transform='scaleY('+Math.min(1,run.cooldown/2)+')';
    const ab=C.ABILITIES.find(a=>a.id===profile.ability),slot=$('abilitySlot');
    slot.hidden=!ab;
    if(ab){
      if(slot.dataset.id!==ab.id || slot.lang!==profile.lang){
        slot.dataset.id=ab.id;slot.lang=profile.lang;
        slot.style.backgroundImage='url(assets/ab-icon-'+ab.id+'.png)';
        slot.style.setProperty('--charge',C.stages.find(district=>district.id===ab.id).accent);
        slot.title=t('ab_'+ab.id)+' (E)';slot.setAttribute('aria-label',slot.title);
      }
      const ready=run.abilityCooldown<=0&&!run.abilitiesLocked;
      if(run.abilityCooldown>0)specialRechargePending=true;
      if(ready&&specialRechargePending&&run.state==='running'){
        showRecharge(slot,t('abilityReady'));specialRechargePending=false;
      }
      slot.classList.toggle('ready',ready);slot.classList.toggle('locked',run.abilitiesLocked);
      slot.disabled=!ready||run.state!=='running';
      $('abilityFill').style.transform='scaleY('+Math.min(1,run.abilityCooldown/ab.cooldown)+')';
    }
    if(livesShown!==null&&run.lives<livesShown&&!run.tutorial)heartLoss(livesShown-run.lives);
    if(livesShown!==null&&run.lives>livesShown)heartGainDue+=run.lives-livesShown;livesShown=run.lives;
    if(heartGainDue&&run.state==='running'&&!page){heartGain(heartGainDue);heartGainDue=0;}
    $('hearts').textContent='♥'.repeat(run.lives);$('score').textContent=run.heals;$('dist').textContent=fmtDist(run.distance);$('distBest').textContent=fmtDist(run.startBest);$('distBox').classList.toggle('beating',run.newBest);
    const p=run.patient;
    const call=p?(p.retry>0?t('retryCall'):p.x<run.player.x-48?t('passed'):t(p.heavy?'heavy':'light')+' · '+Math.max(0,Math.round((p.x-run.player.x)*C.METRES_PER_PIXEL))+' m  ·  '+t('approach')):'';
    $('callout').textContent=run.nearDoor?t('door'):call;
    $('notice').textContent=messageTime>0?t(message):'';
    if(!storageIssue)$('channel').textContent=t('stage')+' 0'+(run.stageIndex+1)+' / 04 · '+localName(C.stages[run.stageIndex].title)+(run.boost>0?' · ⚡ '+run.boost.toFixed(1)+' s':'');
  }
  const menuCues=new Set(['settings','crew','gear','market','abilityMenu','mapToggle','route','mtab','mcrew','setLang','controlsToggle','introGo','pause']);
  function action(act,id,level){
    if(menuCues.has(act))sound.effect('menu-tap');
    if(['close','leave','resume'].includes(act))sound.effect('back');
    if(act==='lang'){profile.lang=profile.lang==='en'?'ko':'en';save();locale();return;}
    if(act==='sound'){profile.muted=!profile.muted;sound.settings();sound.unlock();sound.effect('menu-tap');save();locale();return;}
    if(act==='abilityMenu'&&!run){open('abilities');const card=panel.querySelector('.ability-card[aria-pressed="true"]')||panel.querySelector('.ability-card');card?.scrollIntoView({block:'center'});card?.focus({preventScroll:true});return;}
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
    if(act==='pause'){if(page==='paused')resume();else pause();return;}
    if(act==='resume'){resume();return;}
    if(act==='route'&&!run&&C.stages[Number(id)]){
      if(!C.owns(profile,'map',C.stages[Number(id)].id)){mapMenu(false);marketTab='maps';open('market');return;}
      const next=Number(id),poster=$('poster');mapMenu(false);document.querySelector('.map-current').focus({preventScroll:true});
      if(next===selectedStage)return;
      const swap=()=>{selectedStage=profile.stage=next;save();routeCards();};
      if(profile.reduced){swap();return;}
      // Fade through black, swap the district background at the darkest point, fade back in.
      poster.classList.remove('swap');void poster.offsetWidth;poster.classList.add('swap');
      setTimeout(swap,380);setTimeout(()=>poster.classList.remove('swap'),950);return;
    }
    if(act==='mapToggle'){mapMenu(!pickerOpen());return;}
    if(act==='tutorial'&&!run){startTutorial();return;}
    if(act==='tutGo'&&page==='tutDone'){resume();return;}
    if(act==='market'&&!run){marketCrew=marketCrew||profile.selected;open('market');return;}
    if(act==='equipAbility'&&!run){if(C.equipAbility(profile,id)){save();sound.effect('equip');lobby();render();panel.querySelector('[data-act="equipAbility"][data-id="'+id+'"]')?.focus({preventScroll:true});}return;}
    if(act==='abilityShop'&&!run){marketTab='abilities';open('market');return;}
    if(act==='mtab'&&page==='market'){marketTab=['skins','abilities'].includes(id)?id:'maps';render();panel.querySelector('.m-tabs [aria-selected="true"]')?.focus({preventScroll:true});return;}
    if(act==='mcrew'&&page==='market'&&C.CHARACTERS.some(c=>c.id===id)){marketCrew=id;render();panel.querySelector('.m-crew [aria-selected="true"]')?.focus({preventScroll:true});return;}
    if(act==='buy'&&!run){
      const [kind,rest]=String(id).split(':'),[who,iid]=kind==='skin'?rest.split('.'):[null,rest],price=C.PRICES[kind]?.[iid];if(!(price>0))return;
      if(C.owns(profile,kind,iid,who))return;
      if(profile.wallet<price){sound.effect('denied');const m=$('marketMsg');if(m)m.textContent=(price-profile.wallet).toLocaleString()+' '+t('mkNeed');return;}
      if(C.buy(profile,kind,iid,who)){save();wallet?.buy(kind+':'+rest);sound.effect('buy');$('credits').textContent=profile.wallet.toLocaleString();lobby();render();
        const label=kind==='map'?localName(C.stages.find(s=>s.id===iid).title):kind==='ability'?t('ab_'+iid):t(iid)+' · '+name(C.CHARACTERS.find(c=>c.id===who));const m=$('marketMsg');if(m)m.textContent=t('mkBought')+': '+label;
        panel.querySelector('.m-item.owned b')&&[...panel.querySelectorAll('.m-buy')].find(b=>!b.getAttribute('aria-disabled'))?.focus({preventScroll:true});}
      return;}
    if(act==='controlsToggle'){controlsMenu($('controlsCard').hidden);return;}
    if(act==='fullscreen'){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});return;}
    if(act==='drop'){run?.drop();return;}
    if(act==='jump'){run?.jump();return;}
    if(act==='dash'){run?.dash();return;}
    if(act==='useAbility'){run?.useAbility();return;}
    if(act==='interact'){run?.interact();return;}
    if(['tile','beat','signal','vein','maze','valve','module','wave'].includes(act)){run?.input(Number(id||0));paintPuzzle();return;}
    if(act==='outfits'){openOutfit=openOutfit===id?null:id;shop();panel.querySelector('[data-act="outfits"][data-id="'+id+'"]')?.focus({preventScroll:true});return;}
    if(act==='wear'){const [cid,sid]=String(id).split(':');if(!C.owns(profile,'skin',sid,cid)){marketTab='skins';marketCrew=cid;open('market');return;}if(C.equipFor(profile,cid,sid)){save();lobby();shop();sound.effect('equip');panel.querySelector('[data-act="wear"][data-id="'+id+'"]')?.focus({preventScroll:true});}return;}
    if(act==='select'){
      openOutfit=id;const picked=C.selectCharacter(profile,id);if(picked)save();lobby();shop();if(picked)sound.effect('equip');
      panel.querySelector('.crew-card[data-id="'+id+'"]')?.focus({preventScroll:true});return;
    }
    const changed=act==='select' ? C.selectCharacter(profile,id)
      : act==='equip' ? C.equipSkin(profile,id)
      : act==='level' && C.setLevel(profile,id,Number(level));
    if(changed){
      save();lobby();shop();sound.effect('equip');
      panel.querySelector('[data-act="'+act+'"][data-id="'+id+'"][aria-pressed="true"]')?.focus({preventScroll:true});
    }
  }
  document.addEventListener('click',e=>{const pick=e.target.closest('.entry[data-pick]');if(pick&&!e.target.closest('button,[data-act]')){action('select',pick.dataset.pick);return;}const b=e.target.closest('[data-act]');if(['jump','vein'].includes(b?.dataset.act)&&e.detail>0)return;if(b&&!b.disabled)action(b.dataset.act,b.dataset.id,b.dataset.level);});
  modal.addEventListener('cancel',e=>{e.preventDefault();close();});
  // If the browser closes the dialog itself (repeated Esc can skip our cancel handler), resync so the game never freezes.
  modal.addEventListener('close',()=>{
    if(!page)return;
    const was=page;page='';
    if(run?.state==='paused'){resume();return;}
    if(run?.state==='puzzle'||was==='puzzle')open('puzzle');
  });
  const jumpKeys=['KeyW','ArrowUp'];
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('input[type=range]'))return;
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
      if(e.code==='KeyP'){e.preventDefault();pause();return;}
      if(['Space','Enter'].includes(e.code) && run.puzzle.kind==='pulse'){e.preventDefault();run.input(0);}
      return;
    }
    const menuDir={ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]}[e.code];
    if(menuDir&&(page||!run||run.state==='lost')){e.preventDefault();spatialFocus(menuDir);return;}
    if(page==='paused'&&e.code==='KeyP'){resume();return;}
    if(!page && run?.state==='doorMiss'){
      if(['KeyP','Escape'].includes(e.code)){e.preventDefault();pause();}
      if(e.code==='Space')e.preventDefault();
      return;
    }
    if(page||!run||run.state!=='running')return;
    if(e.code==='KeyD'||e.code==='ArrowRight'){e.preventDefault();if(!e.repeat)run.dash();}
    if(e.code==='KeyE'){e.preventDefault();if(!e.repeat)run.useAbility();}
    if(e.code==='KeyS'||e.code==='ArrowDown'){e.preventDefault();if(!e.repeat)run.down(true);}
    if(e.code==='ArrowLeft'||e.code==='KeyA')e.preventDefault();
    if(jumpKeys.includes(e.code)){e.preventDefault();held.add(e.code);run.jump();}
    if(e.code==='Space'){e.preventDefault();run.interact();}
    if(['KeyP','Escape'].includes(e.code)){e.preventDefault();pause();}
  });
  document.addEventListener('keyup',e=>{if(e.code==='Space'&&['running','doorMiss'].includes(run?.state)&&!page)e.preventDefault();
    if(e.code==='Space'&&(swallowSpace||(page==='puzzle'&&run?.puzzle?.kind==='vein'))){e.preventDefault();swallowSpace=false;veinHold=false;}held.delete(e.code);walking.delete(e.code);sprintButtons.delete(e.code);if(e.code==='KeyS'||e.code==='ArrowDown')run?.down(false);});
  function refreshMixReadouts(){
    for(const cell of panel.querySelectorAll('[data-mix]')){
      const k=cell.dataset.mix;
      const gain=Object.hasOwn(scoreGains,k) ? scoreGains[k]*profile.musicVolume : sound.effectGains[k]*profile.effectsVolume;
      const value=profile.muted || !gain ? 0 : Math.max(1,Math.round(100*gain));
      cell.textContent=value+' / 100';
    }
  }
  panel.addEventListener('input',e=>{
    const key=e.target.dataset.volume;
    if(key!=='musicVolume'&&key!=='effectsVolume')return;
    const text=e.target.value+' / 100';
    panel.querySelector('output[for="'+key+'"]').value=text;
    e.target.setAttribute('aria-valuetext',text);
    profile[key]=Number(e.target.value)/100;sound.settings();refreshMixReadouts();save();
  });
  panel.addEventListener('change',e=>{if(e.target.dataset.volume==='effectsVolume')sound.effect('beat');});
  function suspend(){stopInput();if(run&&['running','puzzle','doorMiss'].includes(run.state))pause();}
  window.addEventListener('blur',()=>{sound.background(true);suspend();});
  window.addEventListener('focus',()=>sound.background(document.hidden));
  document.addEventListener('visibilitychange',()=>{sound.background(document.hidden);if(document.hidden)suspend();});
  window.addEventListener('pagehide',()=>{if(run)save();});
  let lastButtons=[];
  function pollPad(){
    let pad;try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);}catch(_){}
    if(!pad){stick=0;sprintButtons.delete('pad');held.delete('pad');lastButtons=[];return;}
    const buttons=pad.buttons.map(b=>b.pressed);
    const prev=lastButtons,edges=buttons.map((v,i)=>v&&!prev[i]);lastButtons=buttons;
    if(edges[9]&&run){if(page==='paused')resume();else if(!page||page==='puzzle')pause();return;}
    if(!page&&run?.state==='doorMiss'){
      if(!buttons[13]&&prev[13])run.down(false);
      if(!buttons[0])held.delete('pad');
      return;
    }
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
    positionResumeControl();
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
    // The helicarrier hovers above the pack, thrusters flickering down at them.
    const ht=performance.now()/1000;scene.menuHeli(g,lead-spacing*1.5+(still?0:Math.sin(ht*.6)*spacing*.35),ground-(61+40)*scale-72*scale,scale,ht,still);
    for(const m of [...crewPack].sort((a,b)=>a.lane-b.lane)){
      if(!still){m.phase+=dt*m.rate;m.drift+=dt*(.35+m.i*.07);}
      const x=lead-m.i*spacing+Math.sin(m.drift)*spacing*.55,y=ground-m.lane*3*scale;
      if(!still){g.save();g.strokeStyle='#dff8ff33';g.lineWidth=1.5;for(let k=0;k<3;k++){const sy=y-(18+k*14)*scale,len=(30+((m.phase*7+k*13)%24))*scale;g.beginPath();g.moveTo(x-14*scale,sy);g.lineTo(x-14*scale-len,sy);g.stroke();}g.restore();}
      // The whole pack wears the outfit chosen for the on-duty character.
      scene.menuRunner(g,m.i,x,y,still?0:m.phase,scale,C.SKINS.find(s=>s.id===costume())||C.SKINS[0]);
    }
  }
  // Main-menu title: now and then BLUE fails like a dying neon tube, flickering off and on 2 or 3 times.
  function neonFailure(){
    const blue=$('neonBlue'),later=(ms,fn)=>setTimeout(fn,ms);
    const next=()=>later(5000+Math.random()*7000,neonFailure);
    if(!blue||$('poster').hidden||document.hidden||profile.reduced){next();return;}
    const flickers=2+(Math.random()<.5?1:0),slice=Math.floor(Math.random()*flickers);let at=0;
    for(let i=0;i<flickers;i++){
      const off=40+Math.random()*90,on=60+Math.random()*140;
      later(at,()=>{blue.classList.add('off');if(i===slice)blue.classList.add('slice');});
      later(at+off,()=>blue.classList.remove('off','slice'));
      at+=off+on;
    }
    later(at,next);
  }
  setTimeout(neonFailure,3000+Math.random()*3000);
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
      if(['running','puzzle','intro','warp','bomb','doorMiss'].includes(run.state)){
        run.move(0);
        if(run.state==='running'&&chapterTime>0){chapterTime-=dt;if(chapterTime<=0)$('chapter').hidden=true;}
        const travelling=run.state==='running';run.update(elapsedFrame,held.size>0);tutorialTick(Math.min(.05,elapsedFrame));if(travelling)elapsed+=dt;messageTime=Math.max(0,messageTime-dt);
        if(travelling && run.state==='running' && run.player.grounded && !run.sliding && !run.stun && run.course.scroll>=nextFootstep){
          nextFootstep=run.course.scroll+90;
          sound.effect('foot');
        }
      }
      if(run.state==='lost'){run.drift(elapsedFrame);elapsed+=dt;}
      scene.paint($('world'),run,profile,elapsed,held.size>0,run.patient?t(run.patient.heavy?'heavy':'light'):'');
      hud();paintPuzzle();
    }
    syncScore();requestAnimationFrame(frame);
  }
  scene.art.addEventListener('load',()=>{lobby();if(page==='shop')shop();});
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)profile.reduced=true;
  locale();syncScore();requestAnimationFrame(frame);
  if(new URLSearchParams(location.search).has('test'))window.__BLUE_TEST__={get run(){return run;},profile,save};
})();
