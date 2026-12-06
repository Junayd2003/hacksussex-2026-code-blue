// Game audio uses one looping music player and short overlapping, predecoded effects.
// Opening index.html directly uses ordinary media elements for local-file compatibility.
window.createBlueAudio = function createBlueAudio(profile, music) {
  const musicFiles = {
    menu: 'code-injection-ghost-steps.mp3',
    rainline: 'code-injection-underbeat.mp3',
    kitsune: 'code-injection-behind-the-darkness.mp3',
    jade: 'code-injection-into-the-code-abyss.mp3',
    solstice: 'code-injection-electric-inferno.mp3'
  };
  const levels = {
    dispatch:.53, foot:.12, land:.32, fragile:.43, jump:.35, double:.39,
    dash:.42, slide:.41, drop:.35, pound:.41, slam:.65, impact:.71, 'shot-hit':.64,
    incident:.39, coin:.23, boost:.59, warning:.54, shot:.42, 'door-slow':.36,
    'net-in':.51, 'net-out':.39, triage:.47, beat:.44, turn:.33, valve:.36,
    module:.36, wave:.33, step:.20, link:.42, bump:.39, wrong:.54, retry:.57,
    healed:.64, life:.66, 'patient-lost':.53, flatline:.56, fracture:.72,
    buy:.44, denied:.40, equip:.33, 'menu-tap':.21, back:.22, tick:.38, go:.48
  };
  const minGap = {foot:.16, coin:.05, step:.055, wrong:.15, turn:.055, bump:.12};
  music.preservesPitch = true;
  const buffers = new Map(), voices = new Set(), lastPlay = new Map();
  let context, musicBus, fxBus, unlocked=false, hidden=document.hidden;
  let track=null, amount=0, speed=1, pendingMusic=false, generation=0;

  function gain(bus, value) {
    if (bus) bus.gain.setTargetAtTime(value, context.currentTime, .025);
  }
  function playingMusic() {
    return unlocked && !hidden && !profile.muted && track && amount>0 && profile.musicVolume>0;
  }
  function applyMix() {
    const fx = profile.muted || hidden ? 0 : profile.effectsVolume;
    const bg = profile.muted || hidden ? 0 : profile.musicVolume * amount;
    if (musicBus) {
      gain(musicBus,bg);
      gain(fxBus,fx);
    } else {
      music.volume=bg;
    }
    if (!playingMusic()) {
      if (pendingMusic) { generation++; pendingMusic=false; }
      music.pause();
    }
    else if (music.paused && !pendingMusic) {
      pendingMusic=true;
      const id=generation;
      music.play().catch(()=>{}).finally(()=>{if(id===generation) pendingMusic=false;});
    }
  }
  function scene(next, volume, rate=1) {
    if (track===next && amount===volume && speed===rate) return;
    if (track!==next) {
      music.pause();
      generation++; pendingMusic=false; track=next;
      if (next) music.src = 'assets/audio/' + musicFiles[next];
    }
    amount=volume; speed=rate; music.playbackRate=rate;
    applyMix();
  }
  function buffer(name) {
    if (!buffers.has(name)) {
      const loading=fetch('assets/audio/sfx-'+name+'.wav')
        .then(response=>{if(!response.ok) throw Error(response.status); return response.arrayBuffer();})
        .then(data=>context.decodeAudioData(data))
        .catch(()=>{buffers.delete(name);return null;});
      buffers.set(name,loading);
    }
    return buffers.get(name);
  }
  function unlock() {
    if (profile.muted || hidden) return;
    if (unlocked && (!context || context.state==='running') && (!playingMusic() || !music.paused)) return;
    if (!unlocked) {
      unlocked=true;
      const Context=window.AudioContext || window.webkitAudioContext;
      if (Context && location.protocol!=='file:') {
        try {
          context=new Context();
          const source=context.createMediaElementSource(music);
          musicBus=context.createGain(); fxBus=context.createGain();
          source.connect(musicBus); musicBus.connect(context.destination); fxBus.connect(context.destination);
          for (const name of ['dispatch','jump','slide','land','foot','coin','menu-tap']) buffer(name);
        } catch (_) { context?.close().catch(()=>{}); context=null; musicBus=null; fxBus=null; }
      }
    }
    if (context && context.state!=='running') context.resume().catch(()=>{});
    applyMix();
  }

  let voiceGeneration=0;
  function quiet() {
    voiceGeneration++;
    for (const voice of voices) voice.stop();
    voices.clear();
  }
  function settings() {
    if (profile.muted || profile.effectsVolume===0) quiet();
    applyMix();
  }
  function background(value) {
    hidden=value;
    if (hidden) quiet();
    applyMix();
  }
  function effect(name) {
    if (!Object.hasOwn(levels,name) || !unlocked || profile.muted || hidden || !profile.effectsVolume) return;
    const at=performance.now()/1000;
    if (at-(lastPlay.get(name)??-1)<(minGap[name]??.035)) return;
    lastPlay.set(name,at);
    const id=voiceGeneration;
    if (context) {
      buffer(name).then(data=>{
        if (!data || id!==voiceGeneration || profile.muted || hidden || performance.now()/1000-at>.45) return;
        const src=context.createBufferSource(), volume=context.createGain();
        src.buffer=data; volume.gain.value=levels[name];
        src.connect(volume); volume.connect(fxBus);
        const voice={stop:()=>src.stop()};
        src.onended=()=>{voices.delete(voice);src.disconnect();volume.disconnect();};
        voices.add(voice);src.start();
      });
    } else {
      const clip=new Audio('assets/audio/sfx-'+name+'.wav');
      clip.volume=levels[name]*profile.effectsVolume;
      const voice={stop:()=>clip.pause()};
      voices.add(voice);
      clip.onended=clip.onerror=()=>voices.delete(voice);
      clip.play().catch(()=>voices.delete(voice));
    }
  }
  return {scene,effect,unlock,settings,background, effectGains:Object.freeze(levels)};
};
