/* Dependency-free Chrome DevTools integration checks. Start server + Chrome first.
   Chrome: --headless=new --remote-debugging-port=9223 --user-data-dir=/tmp/neon-drift-browser */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const out = path.join(__dirname, 'screenshots', 'code-blue');
fs.mkdirSync(out, { recursive: true });
async function main() {
  // An isolated context avoids stale pagehide saves from earlier test tabs.
  const version = await (await fetch('http://127.0.0.1:9223/json/version')).json();
  const browser = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { browser.onopen = resolve; browser.onerror = reject; });
  let browserId = 0; const browserPending = new Map();
  browser.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const p = browserPending.get(m.id); browserPending.delete(m.id); m.error ? p?.reject(Error(JSON.stringify(m.error))) : p?.resolve(m.result); } };
  const browserSend = (method, params = {}) => new Promise((resolve, reject) => { const id = ++browserId; browserPending.set(id, { resolve, reject }); browser.send(JSON.stringify({ id, method, params })); });
  const { browserContextId } = await browserSend('Target.createBrowserContext');
  const { targetId } = await browserSend('Target.createTarget', { url: 'about:blank', browserContextId });
  const target = (await (await fetch('http://127.0.0.1:9223/json/list')).json()).find(t => t.id === targetId);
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
  async function until(expression, seconds=8) { for (let i = 0; i < seconds*10; i++) { if (await evaluate(expression)) return; await delay(100); } throw Error('Timed out: ' + expression + ' ' + JSON.stringify({errors,state:await evaluate('({state:window.__BLUE_TEST__?.run?.state,distance:window.__BLUE_TEST__?.run?.distance,hidden:document.hidden})')})); }
  async function click(selector) {
    const rect = await evaluate(`(() => { const e=document.querySelector(${JSON.stringify(selector)}); if(!e) throw Error('Missing element'); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...rect, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...rect, button: 'left', clickCount: 1 }); await delay(40);
  }
  async function key(code, key, down = true) { await send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode: code === 'Space' ? 32 : code === 'KeyP' ? 80 : Number(key) ? 48 + Number(key) : 0 }); }
  async function shot(name) { const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(result.data, 'base64')); }
  async function navigate(url) {
    await send('Page.navigate',{url});
    await until('Boolean(window.__BLUE_TEST__ && BlueScene.art.complete && BlueScene.street.naturalWidth>0 && BlueScene.machines.naturalWidth>0 && document.readyState==="complete")');
  }
  const url='http://127.0.0.1:4173/?test';
  const state=()=>evaluate('__BLUE_TEST__.run.state');
  const down=async(code,k)=>{await key(code,k);await key(code,k,false);};
  await send('Page.bringToFront');await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await send('Page.enable');await send('Runtime.enable');await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
  await navigate(url);await shot('home-ko');
  const r='__BLUE_TEST__.run', profile='__BLUE_TEST__.profile';
  const option=(action,id)=>'[data-act="'+action+'"][data-id="'+id+'"]';
  assert.equal(await evaluate('document.querySelectorAll("#routeTabs button:enabled").length'),4);
  await click(option('route',3));
  await click('header [data-act="lang"]');assert.equal(await evaluate('document.documentElement.lang'),'en');
  await click('.hero-copy [data-act="crew"]');assert.equal(await evaluate('panelTitle.textContent'),'Crew roster');
  assert.ok(!/[가-힣]/.test(await evaluate('panel.innerText')));await shot('roster-en');
  for(const id of ['rian','el','mako','kai']){
    await click(option('select',id));assert.equal(await evaluate(profile+'.selected'),id);
    await click(option('tab','outfits'));assert.equal(await evaluate('document.querySelectorAll("[data-act=equip]:enabled").length'),6);
    await click(option('equip','security'));assert.equal(await evaluate(profile+'.equipped['+JSON.stringify(id)+']'),'security');
    await click(option('tab','crew'));
  }
  await click(option('tab','gear'));
  await click(option('level','magnet')+'[data-level="3"]');await click(option('level','magnet')+'[data-level="1"]');
  assert.equal(await evaluate(profile+'.upgrades.magnet'),1);assert.equal(await evaluate(profile+'.wallet'),0);
  await click('#close');await navigate(url);
  assert.equal(await evaluate(profile+'.selected'),'kai');assert.equal(await evaluate(profile+'.stage'),3);
  assert.equal(await evaluate(profile+'.equipped.kai'),'security');
  async function pulse(){
    for(let i=0;i<6 && await state()==='puzzle';i++){
      await evaluate('new Promise(done=>{const frame=()=>{const s='+r+';if(s.state!=="puzzle" || (s.pulsePhase()>.52 && s.pulsePhase()<.59 && s.puzzle.lastBeat!==Math.floor(s.puzzle.elapsed/s.puzzle.period)))done();else requestAnimationFrame(frame);};frame();})');
      await down('Space',' ');
    }
  }
  await click(option('route',0));await click('#start');
  await until(r+'.coins>=1');assert.ok(await evaluate(r+'.distance>0 && '+r+'.moveAxis===0'));
  await until(r+'.boost>0');assert.ok(await evaluate(r+'.velocity===2*'+r+'.cruise'));
  assert.equal(await evaluate('document.querySelector("#overdrive").hidden'),false);
  await shot('boost-en');
  await until(r+'.state==="puzzle"');assert.equal(await evaluate(r+'.puzzle.kind'),'pulse');
  await shot('pulse-en');await click('#dialog [data-act="lang"]');assert.equal(await evaluate('panelTitle.textContent'),'맥박 동기화');
  await down('KeyP','p');assert.equal(await state(),'paused');
  const patientTime=await evaluate(r+'.patient.time');await delay(200);assert.equal(await evaluate(r+'.patient.time'),patientTime);await click('[data-act="resume"]');
  await pulse();assert.equal(await state(),'running');assert.equal(await evaluate(r+'.heals'),1);
  const distance=await evaluate(r+'.distance');await until(r+'.distance>'+distance+'+4');
  await down('KeyP','p');const coins=await evaluate(profile+'.wallet');assert.ok(coins>5);
  await until('Object.keys(localStorage).every(k=>!k.startsWith("codeblue.deposit."))');
  await navigate(url);assert.equal(await evaluate(profile+'.wallet'),coins);
  assert.equal(await evaluate('document.documentElement.lang'),'ko');
  await click(option('route',2));await click('#start');await until(r+'.state==="puzzle"');
  assert.equal(await evaluate(r+'.puzzle.kind'),'circuit');await shot('circuit-ko');
  const turns=await evaluate('(()=>{const tiles='+r+'.puzzle.tiles;for(let a=0;a<9;a++)for(let b=0;b<9;b++){const t=tiles.slice();t[a]=NeonCore.rotate(t[a]);t[b]=NeonCore.rotate(t[b]);if(NeonCore.connected(t))return [a,b];}})()');
  for(const n of turns)if(await state()==='puzzle')await down('Digit'+(n+1),String(n+1));
  assert.equal(await state(),'running');
  // Reach a vessel call using the normal distance/physics rules, then solve using actual pointer events.
  function solveVeins(board){const spiral=[0,1,2,3,4,9,14,19,24,23,22,21,20,15,10,5,6,7,8,13,18,17,16,11,12];for(const flip of [false,true])for(let turn=0;turn<4;turn++){const list=spiral.map(id=>{let x=id%5,y=Math.floor(id/5);if(flip)x=4-x;for(let i=0;i<turn;i++)[x,y]=[4-y,x];return 5*y+x;});const p=[list.slice(0,7),list.slice(7,16),list.slice(16)];if(p.every((v,i)=>v[0]===board.pairs[i][0]&&v.at(-1)===board.pairs[i][1]))return p;}}
  async function advance(stopAtVessels){await evaluate(`(()=>{
    const r=__BLUE_TEST__.run;
    for(let frame=0;frame<18000 && ['running','puzzle'].includes(r.state);frame++){
      const q=r.puzzle;
      if(q?.kind==='vein'){
        if(${stopAtVessels})break;
        for(const path of (${solveVeins})(q.veins))for(const cell of path)r.input(cell);
      }
      if(q?.kind==='sequence'&&q.elapsed>q.sequence.length*.72+.3)r.input(q.sequence[q.hits]);
      if(q?.kind==='pulse'&&Math.abs(r.pulsePhase()-.62)<.04)r.input(0);
      if(q?.kind==='circuit'){
        outer:for(let a=0;a<9;a++)for(let b=0;b<9;b++){
          const t=q.tiles.slice();t[a]=NeonCore.rotate(t[a]);t[b]=NeonCore.rotate(t[b]);
          if(NeonCore.connected(t)){r.input(a);if(r.state==='puzzle')r.input(b);break outer;}
        }
      }
      if(r.course.shots.some(s=>Math.abs(s.x-r.player.x)<95 && Math.abs(s.y-r.player.y+24)<65))r.dash();
      r.update(1/60);
    }
  })()`);}
  await advance(true);
  assert.equal(await evaluate(r+'.puzzle.kind'),'vein');await shot('vein-ko');
  const paths=await evaluate(' ('+solveVeins+')('+r+'.puzzle.veins)');
  for(const path of paths){
    const points=await evaluate('('+JSON.stringify(path)+').map(i=>{const c=document.querySelectorAll(".veins button")[i].getBoundingClientRect();return {x:c.x+c.width/2,y:c.y+c.height/2};})');
    await send('Input.dispatchMouseEvent',{type:'mousePressed',...points[0],button:'left',clickCount:1});
    for(const pt of points.slice(1))await send('Input.dispatchMouseEvent',{type:'mouseMoved',...pt,buttons:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',...points.at(-1),button:'left',clickCount:1});
  }
  assert.equal(await state(),'running');assert.ok(await evaluate(r+'.heals>=2'));
  await advance(false);assert.equal(await state(),'won');
  assert.ok(await evaluate(r+'.elapsed>100'));await click('#dialog [data-act="nextStage"]');
  assert.equal(await evaluate(r+'.stageIndex'),3);assert.equal(await evaluate(r+'.credits'),0);
  await click('#pause');await click('[data-act="leave"]');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await shot('home-mobile');await click('#start');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  async function touchButton(act){
    const pos=await evaluate('(()=>{const b=document.querySelector("[data-act='+act+']");b.scrollIntoView({block:"center"});const rect=b.getBoundingClientRect();return{x:rect.x+rect.width/2,y:rect.y+rect.height/2};})()');
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...pos,id:1}]});await delay(250);
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await touchButton('jump');assert.ok(await evaluate(r+'.player.y<310'));
  await touchButton('right');assert.ok(await evaluate(r+'.distance>0'));
  await evaluate('window.testPad={buttons:Array.from({length:16},()=>({pressed:false}))};Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>[testPad]});');
  async function padTap(i){await evaluate('testPad.buttons['+i+'].pressed=true');await delay(100);await evaluate('testPad.buttons['+i+'].pressed=false');await delay(80);}
  await padTap(9);assert.equal(await state(),'paused');await padTap(9);assert.equal(await state(),'running');await padTap(2);assert.ok(await evaluate(r+'.cooldown>0'));
  await navigate('file://'+path.join(__dirname,'..','index.html')+'?test');await click('#start');assert.equal(await state(),'running');
  assert.deepEqual(errors,[]);console.log('PASS free options, personal wallet, automatic contact and resumption, ×2 boost, pulse/circuit/vessel inputs, bilingual UI, touch, pad and offline launch.');
  ws.close();await browserSend('Target.disposeBrowserContext',{browserContextId});browser.close();
}
main().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>setTimeout(()=>process.exit(process.exitCode||0),80));
