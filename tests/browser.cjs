/* Dependency-free Chrome DevTools integration checks. Start server + Chrome first.
   Chrome: --headless=new --remote-debugging-port=9223 --user-data-dir=/tmp/neon-drift-browser */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const chrome = process.env.CODE_BLUE_TEST_CHROME || 'http://127.0.0.1:9223';
const url = new URL('/?test', process.env.CODE_BLUE_TEST_URL || 'http://127.0.0.1:4173').href;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const out = path.join(__dirname, 'screenshots', 'code-blue');
fs.mkdirSync(out, { recursive: true });
async function main() {
  // An isolated context avoids stale pagehide saves from earlier test tabs.
  const version = await (await fetch(new URL('/json/version', chrome))).json();
  const browser = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { browser.onopen = resolve; browser.onerror = reject; });
  let browserId = 0; const browserPending = new Map();
  browser.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const p = browserPending.get(m.id); browserPending.delete(m.id); m.error ? p?.reject(Error(JSON.stringify(m.error))) : p?.resolve(m.result); } };
  const browserSend = (method, params = {}) => new Promise((resolve, reject) => { const id = ++browserId; browserPending.set(id, { resolve, reject }); browser.send(JSON.stringify({ id, method, params })); });
  const { browserContextId } = await browserSend('Target.createBrowserContext');
  const { targetId } = await browserSend('Target.createTarget', { url: 'about:blank', browserContextId });
  const target = (await (await fetch(new URL('/json/list', chrome))).json()).find(t => t.id === targetId);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0; const pending = new Map(), errors = [];
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { const item = pending.get(message.id); pending.delete(message.id); if (message.error) item?.reject(Error(JSON.stringify(message.error))); else item?.resolve(message.result); }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || ''));
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
  };
  function send(method, params = {}) { return new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); }); }
  async function evaluate(expression) { const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result.value; }
  async function until(expression, seconds=8, pollMs=100) {
    const deadline = performance.now() + seconds*1000;
    do {
      if (await evaluate(expression)) return;
      await delay(pollMs);
    } while (performance.now() < deadline);
    const snapshot = await evaluate('({state:window.__BLUE_TEST__?.run?.state,distance:window.__BLUE_TEST__?.run?.distance,hidden:document.hidden})');
    throw Error('Timed out: ' + expression + ' ' + JSON.stringify({errors, snapshot}));
  }
  async function centre(selector) {
    const query = JSON.stringify(selector);
    for (let attempt = 0; attempt < 40; attempt++) {
      const point = await evaluate(`(() => {
        const button=document.querySelector(${query});
        if (!button || !button.getClientRects().length) return null;
        button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
        const rect=button.getBoundingClientRect();
        const x=rect.x+rect.width/2, y=rect.y+rect.height/2;
        return button.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
      })()`);
      if (point) return point;
      await delay(50);
    }
    throw Error('Button did not become clickable: ' + selector);
  }
  async function click(selector) {
    const rect = await centre(selector);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...rect, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...rect, button: 'left', clickCount: 1 }); await delay(40);
  }
  async function key(code, key, down = true) { await send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode: code === 'Space' ? 32 : code === 'KeyP' ? 80 : Number(key) ? 48 + Number(key) : 0 }); }
  async function shot(name) { const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(result.data, 'base64')); }
  async function navigate(url) {
    await evaluate('window.leavingTestPage=true');
    const navigation = await send('Page.navigate',{url});
    assert.ok(!navigation.errorText, navigation.errorText);
    await until('Boolean(!window.leavingTestPage && window.__BLUE_TEST__ && BlueScene.art.complete && BlueScene.street.naturalWidth>0 && BlueScene.machines.naturalWidth>0 && document.readyState==="complete")');
  }
  const state=()=>evaluate('__BLUE_TEST__.run.state');
  const down=async(code,k)=>{await key(code,k);await key(code,k,false);};
  await send('Page.bringToFront');await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await send('Page.enable');await send('Runtime.enable');await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
  const run = '__BLUE_TEST__.run';
  const profile = '__BLUE_TEST__.profile';
  const option = (action, id) => `[data-act="${action}"][data-id="${id}"]`;
  const walletSettled = 'Object.keys(localStorage).every(k=>!k.startsWith("codeblue.deposit.") && !k.startsWith("codeblue.buy."))';

  async function chooseDistrict(index) {
    await click('.map-current');
    await click(option('route', index));
    await until(`${profile}.stage === ${index}`);
  }
  async function enterTriage(kind) {
    // Live dispatch now randomises every patient. Set up the encounter this test exercises.
    await until(run + '.state === "running"');
    await evaluate(`${run}.spawnPatient(${run}.player.x+45, ${kind !== 'pulse'}, ${JSON.stringify(kind)})`);
    await until('Boolean(document.querySelector("[data-act=introGo]"))', 28);
    assert.equal(await state(), 'paused');
    assert.equal(await evaluate(run + '.puzzle.kind'), kind);
    await click('[data-act=introGo]');
    await until(run + '.state === "puzzle"');
  }
  async function checkRecovery(expectedHeals) {
    await until('Boolean(document.querySelector(".solve-stamp"))', 2);
    assert.ok(await evaluate(run + '.recovered && document.querySelector(".bedside .stable") !== null'));
    assert.equal(await evaluate(run + '.heals'), expectedHeals);
    await until(run + '.state === "running"');
    const distance = await evaluate(run + '.distance');
    await until(`${run}.distance > ${distance}`);
  }
  async function tap(selector) {
    const point = await centre(selector);
    await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[point]});
    await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  }
  async function endRun() {
    await click('#pause');
    await until(run + '.state === "paused"');
    await click('[data-act=flatline]');
    await until('!document.querySelector("#death").hidden && document.querySelector("#death").classList.contains("ready")');
    assert.equal(await state(), 'lost');
  }
  try {
    const playtest = new URL(url);
    let playtestKey = process.env.CODE_BLUE_PLAYTEST_KEY || '';
    if (!playtestKey) { try { playtestKey = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', '.playtest-key'), 'utf8').trim(); } catch (_) {} }
    assert.ok(playtestKey, 'Set CODE_BLUE_PLAYTEST_KEY or create .playtest-key to run the playtest checks');
    playtest.searchParams.set('playtest', playtestKey);
    await navigate(playtest.href);
    assert.equal(await evaluate(profile + '.wallet'), 0);
    assert.equal(await evaluate('document.querySelectorAll("#routeTabs .locked").length'), 0);
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".controls-toggle")).borderTopColor'),'rgb(70, 84, 107)');
    await click('.controls-toggle');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".controls-toggle")).borderTopColor'),'rgb(131, 197, 255)');
    await click('.controls-toggle');
    await click('.crew-icon');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".duty"),"::before").backgroundColor'),'rgb(137, 232, 170)');
    const crewIds = await evaluate('NeonCore.CHARACTERS.map(c => c.id)');
    const skinIds = await evaluate('NeonCore.SKINS.map(s => s.id)');
    for (const crew of crewIds) {
      await click(option('select', crew));
      for (const skin of skinIds) {
        const button = option('wear', crew + ':' + skin);
        await click(button);
        assert.equal(await evaluate(`document.querySelector(${JSON.stringify(button)}).getAttribute('aria-pressed')`), 'true');
      }
    }
    await click('#close');
    assert.equal(await evaluate(profile + '.wallet'), 0);
    const districtCount = await evaluate('NeonCore.stages.length');
    const districtMusic = ['code-injection-underbeat.mp3', 'code-injection-behind-the-darkness.mp3', 'code-injection-into-the-code-abyss.mp3', 'code-injection-electric-inferno.mp3'];
    assert.equal(districtCount, districtMusic.length);
    for (let index = 0; index < districtCount; index++) {
      await chooseDistrict(index);
      await click('#start');
      await until(run + '.distance > 0');
      assert.equal(await evaluate(run + '.stageIndex'), index);
      await until(`scoreMusic.currentSrc.endsWith('/${districtMusic[index]}') && scoreMusic.loop && !scoreMusic.paused && scoreMusic.currentTime > 0`);
      await navigate(playtest.href);
      assert.equal(await evaluate(profile + '.stage'), index);
    }
    assert.deepEqual(await evaluate(profile + '.equipped'), Object.fromEntries(crewIds.map(crew => [crew, skinIds.at(-1)])));
    assert.equal(await evaluate('localStorage.getItem(NeonCore.KEY)'), null);
    assert.equal(await evaluate('localStorage.getItem("codeblue.player.key")'), null);
    console.log('PASS all-unlocked playtest: district dispatch, crew outfits, reload and isolated save/wallet');

    await click('#start');
    await until(run + '.distance > 0');
    const pauseLocation = await centre('#pause');
    await click('#pause');
    assert.equal(await evaluate('document.getElementById("dialog").contains(pause) && pause.getAttribute("aria-label") === "Resume"'), true);
    const resumeLocation = await centre('#pause');
    assert.ok(Math.abs(pauseLocation.x-resumeLocation.x)<2 && Math.abs(pauseLocation.y-resumeLocation.y)<2);
    await click('#pause');
    await until(run + '.state === "running"');
    const dashColour = 'rgb(255, 218, 84)', rechargeColour = 'rgb(53, 186, 255)';
    const dashGlyphColour = 'getComputedStyle(dodge.querySelector(".dash-glyph")).color';
    assert.equal(await evaluate(dashGlyphColour), dashColour);
    await click('#dodge');
    await until(run + '.cooldown > 0');
    await click('#abilitySlot');
    await until(run + '.abilityCooldown > 0');
    assert.ok(await evaluate(run+'.timeSlow>0'),'Rainline Overclock activated');
    const pace=await evaluate(`new Promise(resolve=>{
      const r=${run}, distance=r.distance, world=r.course.clock, time=r.time;
      setTimeout(()=>resolve({metres:r.distance-distance,seconds:r.time-time,world:r.course.clock-world,cruiseMps:r.cruise*NeonCore.METRES_PER_PIXEL}),240);
    })`);
    assert.ok(pace.seconds>0 && pace.metres>=pace.cruiseMps*pace.seconds*.95,'full running distance while the world slows');
    assert.ok(Math.abs(pace.world/pace.seconds-.35)<.01,'slowed world clock');
    await evaluate(run + '.cooldown = .04');
    await until('dodge.classList.contains("recharged") && dodge.querySelector(".charge-label")', 2, 16);
    assert.equal(await evaluate('getComputedStyle(dodge, "::before").borderTopColor'), rechargeColour);
    assert.equal(await evaluate('getComputedStyle(dodge.querySelector(".charge-label")).color'), rechargeColour);
    assert.equal(await evaluate(dashGlyphColour), dashColour);
    // Keep incidental traffic from ending the one-heart trial while checking its HUD.
    await evaluate(`${run}.protection = 20; ${run}.patient = null; ${run}.nextPatientAt = 1e8`);
    await until('!dodge.classList.contains("recharged")', 2);
    for (const [kind, multiplier, speed] of [['blue',1.5,25],['red',3,50]]) {
      if (kind === 'red') {
        await click('#abilitySlot');
        await until(run + '.abilityCooldown > 0');
      }
      await evaluate(`${run}.door={kind:"${kind}",x:${run}.player.x+68}`);
      await until(`${run}.doorPrompt && ${run}.nearDoor`,2,16);
      await evaluate(`${run}.door.x=${run}.player.x-62`);
      await until(`${run}.state==="doorMiss"`,2,16);
      const frozenDistance=await evaluate(run+'.distance');
      await down('Space',' ');
      assert.equal(await evaluate(run+'.distance'),frozenDistance);
      assert.equal(await evaluate(run+'.netRun'),null);
      await evaluate(`${run}.door.x=${run}.player.x+50`);
      await until(`${run}.state==="running"`,2,16);
      await down('Space',' ');
      assert.equal(await evaluate(run+'.netRun'),null);
      await evaluate(`${run}.door={kind:"${kind}",x:${run}.player.x+68}`);
      await until(`${run}.doorPrompt && ${run}.nearDoor`,2,16);
      await down('Space',' ');
      await until(`!netPop.hidden && netPop.classList.contains("${kind}") && netPopKhrome.textContent==="×${multiplier}" && netPopSpeed.textContent.includes("+${speed}%")`);
      assert.ok(await evaluate('abilitySlot.disabled && dodge.disabled'));
      assert.equal(await evaluate(run+'.doorPrompt'),null);
      await click('#pause');
      await evaluate(`${run}.netRun.left=12.01`);
      await until('!netPop.hidden');
      await evaluate(`${run}.netRun.left=12`);
      await until('netPop.hidden');
      assert.equal(await evaluate('document.getElementById("netRun")'),null);
      await click('#pause');
      await evaluate(`${run}.abilityCooldown=.01`);
      await evaluate(run + '.endNetRun()');
      await until('!abilitySlot.disabled && abilitySlot.classList.contains("recharged")');
      assert.equal(await evaluate('dodge.classList.contains("recharged")'), false, 'unlocking an unused dash does not replay its flash');
    }
    console.log('PASS pause toggles in place, round ability controls, missed door lockouts and both net entry panels');

    // Resume a partially played round. The regular dispatcher selects the missing treatment.
    await evaluate(`${profile}.patientPuzzleCycle=['pulse','blood','circuit','vein','maze','energy'];
      ${run}.patient=null;${run}.boost=0;${run}.nextPatientAt=${run}.course.scroll;`);
    await until(`${run}.patient?.kind==="wave"`);
    await evaluate(`${run}.patient.platform=null;${run}.patient.x=${run}.player.x+36;${run}.patient.y=${run}.player.y`);
    await until('document.querySelector("[data-act=introGo]")');
    assert.ok(await evaluate('document.querySelector("#panel .keyrows").textContent.includes("Choose a waveform slider")'));
    await click('[data-act=introGo]');
    await until('document.querySelector("#waveScope")');
    const board=await evaluate(run+'.puzzle.wave');
    for(let slider=0;slider<3;slider++){
      const adjustment=board.target[slider]-board.cur[slider];
      for(let step=0;step<Math.abs(adjustment);step++){
        await click(option('wave',slider*2+Number(adjustment>0)));
      }
    }
    await until('document.querySelector(".solve-stamp")');
    assert.equal(await evaluate(profile+'.patientPuzzleCycle.at(-1)'),'wave');
    console.log('PASS scheduled NPC opens Neural Signal Repair with instructions, live slider controls and a successful rescue');

    // First regular launch in the same browser that already played the unlocked demo.
    await navigate(url);
    await until(walletSettled);
    assert.equal(await evaluate(profile + '.wallet'), 0);
    assert.equal(await evaluate('credits.textContent'), '0');
    assert.equal(await evaluate(profile + '.stage'), 0);
    assert.equal(await evaluate('document.querySelectorAll("#routeTabs .locked").length'), 3);
    assert.deepEqual(await evaluate(profile + '.owned'), {skin: [], map: [], ability: []});
    assert.deepEqual(await evaluate(profile + '.equipped'), {});
    assert.equal(await evaluate(profile + '.ability'), null);
    assert.ok(await evaluate(`Object.values(${profile}.upgrades).every(level => level === 0)`));
    assert.ok(await evaluate('JSON.parse(localStorage.getItem(NeonCore.KEY + ".playtest")).owned.ability.length > 0'));
    console.log('PASS first regular launch has a zero balance and starter inventory after demo play');

    // A returning player can afford Jade and one outfit. Purchases go through the real market.
    const prices = await evaluate('NeonCore.PRICES');
    const budget = prices.map.jade + prices.skin.security;
    const boot = await evaluate(`document.querySelector('meta[name="codeblue-boot"]')?.content || ''`);
    const fixture = await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `localStorage.removeItem('codeblue.player.key'); localStorage.setItem('codeblue.boot', ${JSON.stringify(boot)}); localStorage.setItem('neon-drift.save.v1', JSON.stringify({version:1, wallet:${budget}, lang:'en', upgrades:{magnet:1}}))`
    });
    await navigate(url);
    await send('Page.removeScriptToEvaluateOnNewDocument', {identifier:fixture.identifier});
    await until(walletSettled);
    assert.equal(await evaluate(profile + '.wallet'), budget);
    await click('.settings-gear');
    await click(option('setLang', 'ko'));
    assert.equal(await evaluate('document.documentElement.lang'), 'ko');
    assert.ok(await evaluate('document.querySelector("section[aria-labelledby=musicCredits]").textContent.includes("DavidKBD")'));
    assert.ok(await evaluate('document.querySelectorAll("section[aria-labelledby=musicCredits] a")[1].href === "https://creativecommons.org/licenses/by/4.0/"'));
    const volumeText = key => evaluate(`document.querySelector('output[for="${key}"]').value`);
    assert.equal(await volumeText('musicVolume'),'60 / 100');
    assert.equal(await volumeText('effectsVolume'),'15 / 100');
    await click('.sound-levels summary');
    assert.equal(await evaluate('document.querySelectorAll("[data-mix]").length'),50);
    assert.equal(await evaluate(`document.querySelector('[data-mix="jump"]').textContent`),'5 / 100');
    await evaluate('document.getElementById("effectsVolume").focus()');
    await down('ArrowLeft','ArrowLeft');
    assert.equal(await volumeText('effectsVolume'),'14 / 100');
    await down('End','End');
    assert.equal(await volumeText('effectsVolume'),'100 / 100');
    assert.equal(await evaluate(`document.querySelector('[data-mix="jump"]').textContent`),'35 / 100');
    await click('#panel [data-act=sound]');
    assert.ok(await evaluate('Array.from(document.querySelectorAll("[data-mix]"),e=>e.textContent).every(v=>v==="0 / 100")'));
    await click('#panel [data-act=sound]');
    await click('#close');
    await until('scoreMusic.currentSrc.endsWith("/code-injection-ghost-steps.mp3") && scoreMusic.currentTime > 0');
    await click('#soundToggle');
    assert.equal(await evaluate(profile + '.muted'), true);
    await until('scoreMusic.paused');
    await click('#soundToggle');
    await until('!scoreMusic.paused');
    await shot('home-ko');
    await click('.settings-gear');
    await click(option('setLang', 'en'));
    await click('#close');

    await click('.map-current');
    assert.equal(await evaluate('document.querySelectorAll("#routeTabs .locked").length'), 3);
    await click(option('route', 3));
    await click(option('buy', 'map:solstice'));
    assert.ok((await evaluate('document.querySelector("#marketMsg").textContent')).includes((prices.map.solstice - budget).toLocaleString('en')));
    assert.equal(await evaluate(profile + '.wallet'), budget);
    await click(option('buy', 'map:jade'));
    await until(walletSettled);
    assert.equal(await evaluate(profile + '.wallet'), prices.skin.security);
    await click('#close');
    await chooseDistrict(2);
    await click('.crew-icon');
    assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".crew-card b"), b=>b.textContent)'), ['Reina','David','Lucy','Mako']);
    await shot('roster-en');
    for (const id of ['rian','el','mako','kai']) {
      await click(option('select', id));
      assert.equal(await evaluate(profile + '.selected'), id);
      assert.equal(await evaluate('document.querySelectorAll(".outfit-wheel button").length'), 6);
      assert.equal(await evaluate('document.querySelectorAll(".outfit-wheel .locked").length'), 5);
    }
    await click(option('wear', 'kai:security'));
    await click(option('buy', 'skin:kai.security'));
    await until(walletSettled);
    assert.equal(await evaluate(profile + '.wallet'), 0);
    await click('#close');
    await click('.crew-icon');
    await click(option('wear', 'kai:security'));
    await click(option('select', 'el'));
    assert.ok(await evaluate('document.querySelector(\'[data-id="el:security"]\').classList.contains("locked")'));
    await click(option('select', 'kai'));
    assert.equal(await evaluate('document.querySelector(\'[data-id="kai:security"]\').getAttribute("aria-pressed")'), 'true');
    await click('#close');
    await navigate(url);
    assert.deepEqual(await evaluate(`[${profile}.selected,${profile}.equipped.kai,${profile}.stage,${profile}.upgrades.magnet]`), ['kai','security',2,1]);
    console.log('PASS district and outfit purchases, crew loadout and saved profile restoration');

    await chooseDistrict(0);
    await click('#start');
    await until(run + '.distance > 0');
    await until('scoreMusic.currentSrc.endsWith("/code-injection-underbeat.mp3") && scoreMusic.currentTime > 0');
    assert.equal(await evaluate(run + '.moveAxis'), 0);
    await enterTriage('pulse');
    assert.equal(await evaluate('getComputedStyle(pulseZone).borderLeftColor'),'rgb(137, 232, 170)');
    await shot('pulse-en');
    await down('KeyP', 'p');
    assert.equal(await state(), 'paused');
    const clocks = () => evaluate(`[${run}.puzzle.elapsed, ${run}.patient.time, ${run}.distance]`);
    const frozen = await clocks();
    await delay(220);
    assert.deepEqual(await clocks(), frozen);
    await click('[data-act=resume]');
    for (let hits = 0; hits < 3; hits++) {
      // Press on the observed beat in the same browser task; a CDP round trip can miss the last, narrow window.
      await until(`(() => {
        const r=${run}, p=r.puzzle;
        if (p?.hits!==${hits} || p.lastBeat===Math.floor(p.elapsed/p.period) || Math.abs(r.pulsePhase()-.62)>.035) return false;
        const target=document.activeElement, press={code:'Space',key:' ',bubbles:true,cancelable:true};
        target.dispatchEvent(new KeyboardEvent('keydown',press));
        target.dispatchEvent(new KeyboardEvent('keyup',press));
        return true;
      })()`, 4, 16);
    }
    await checkRecovery(1);

    // Place pickups on the runner's path. Collision, reward, speed and HUD use the game loop.
    const coinsBefore = await evaluate(run + '.coins');
    await evaluate(`for (const kind of ['coin','boost']) {
      const r=${run}; r.course.pickups.push({kind, x:r.player.x+15, y:r.player.y-25});
    }`);
    await until(`${run}.boost > 0 && !document.querySelector("#overdrive").hidden`);
    assert.ok(await evaluate(`${run}.velocity === 2*${run}.cruise && ${run}.coins > ${coinsBefore}`));
    await shot('boost-en');
    await down('KeyP', 'p');
    assert.equal(await state(), 'paused');
    await until(walletSettled);
    const balance = await evaluate(profile + '.wallet');
    assert.ok(balance > 1);
    await navigate(url);
    assert.equal(await evaluate(profile + '.wallet'), balance);
    await click('.settings-gear');
    await click(option('setLang', 'ko'));
    await click('#close');
    await chooseDistrict(2);
    await navigate(url);
    assert.equal(await evaluate('document.documentElement.lang'), 'ko');
    await click('#start');
    await until('scoreMusic.currentSrc.endsWith("/code-injection-into-the-code-abyss.mp3") && scoreMusic.currentTime > 0');
    await enterTriage('circuit');
    await shot('circuit-ko');
    const rotations = await evaluate(`(() => {
      const tiles=${run}.puzzle.tiles;
      return tiles.map((mask,i)=>{
        let n=0;
        while(mask!==tiles.solution[i] && n<4){mask=NeonCore.rotate(mask);n++;}
        return n;
      });
    })()`);
    assert.equal(rotations.length, 16);
    for (const [cell, turns] of rotations.entries()) {
      assert.ok(turns < 4);
      for (let i=0; i<turns && await state()==='puzzle'; i++) await click(option('tile',cell));
    }
    await checkRecovery(1);

    await enterTriage('vein');
    await shot('vein-ko');
    const paths = await evaluate(run + '.puzzle.veins.solution');
    assert.equal(paths.length, 4);
    for (const [strand, cells] of paths.entries()) {
      let point = await centre(option('vein', cells[0]));
      await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
      for(let i=1; i<cells.length; i++) {
        point = await centre(option('vein', cells[i]));
        await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point,buttons:1});
        // Let the browser deliver this cell before sending another coalescible pointer move.
        await until(`${run}.heals===2 || ${run}.puzzle?.veins.paths[${strand}].at(-1)===${cells[i]}`,1,16);
      }
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
    }
    await checkRecovery(2);
    assert.ok(await evaluate(run + '.finish === Infinity'));
    await endRun();
    await click('#deathReplay');
    await until(run + '.state === "running"');
    assert.deepEqual(await evaluate(`[${run}.stageIndex,${run}.heals]`), [2,0]);
    await endRun();
    await click('#deathBase');
    await until('!__BLUE_TEST__.run');
    console.log('PASS auto-run, pulse, circuit, vessel tracing, recoveries, ×2 boost, wallet and endless-run replay');

    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await shot('home-mobile');
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
    await tap('.settings-gear');
    await tap(option('setLang','en'));
    assert.equal(await evaluate('document.documentElement.lang'), 'en');
    await tap('#close');
    await tap('#start');
    await until(run + '.distance > 0');
    await tap('#pause');
    await until(run + '.state === "paused"');
    await tap('[data-act=resume]');
    await until(run + '.state === "running"');
    await evaluate(`window.testPad={buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]};
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[testPad]});`);
    async function padTap(i) {
      await evaluate(`testPad.buttons[${i}].pressed=true`);
      await delay(100);
      await evaluate(`testPad.buttons[${i}].pressed=false`);
      await delay(80);
    }
    await padTap(9); assert.equal(await state(),'paused');
    await padTap(9); assert.equal(await state(),'running');
    await padTap(2); assert.ok(await evaluate(run + '.cooldown>0'));
    const offline = pathToFileURL(path.resolve(__dirname,'..','index.html'));
    offline.search='test';
    await navigate(offline.href);
    await click('#start');
    await until(run + '.distance > 0');
    const runningVolume = await evaluate('scoreMusic.volume');
    assert.ok(runningVolume > 0);
    await evaluate(`${run}.spawnPatient(${run}.player.x+45,true,'pulse')`);
    await until('Boolean(document.querySelector("[data-act=introGo]"))');
    assert.equal(await evaluate('scoreMusic.volume'), runningVolume);
    await click('[data-act=introGo]');
    await until(run + '.state === "puzzle"');
    const puzzleTime = await evaluate('scoreMusic.currentTime');
    await until(`scoreMusic.currentTime > ${puzzleTime} + 0.1`);
    assert.equal(await evaluate('scoreMusic.volume'), runningVolume);
    await evaluate(run + '.success()');
    await until('Boolean(document.querySelector(".solve-stamp"))');
    assert.equal(await evaluate('scoreMusic.volume'), runningVolume);
    await until(run + '.state === "running"');
    assert.equal(await evaluate('scoreMusic.volume'), runningVolume);
    assert.deepEqual(errors,[]);
    console.log('PASS mobile touch, gamepad, offline launch and browser error checks');
  } finally {
    ws.close();
    await browserSend('Target.disposeBrowserContext',{browserContextId});
    browser.close();
  }
}
main().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>setTimeout(()=>process.exit(process.exitCode||0),80));
