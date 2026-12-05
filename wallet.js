// Pending per-run totals survive reloads. Replaying a deposit is safe after a network failure.
window.playerWallet = function(storage, openingBalance, onBalance) {
  if (!storage || !['http:','https:'].includes(location.protocol) || !window.crypto?.getRandomValues) return null;
  const keyName='codeblue.player.key';
  let token, prefix, buyPrefix;
  try {
    token=storage.getItem(keyName);
    if(!token || !/^[a-f0-9]{64}$/.test(token)){
      token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
      storage.setItem(keyName,token);
      storage.setItem('codeblue.deposit.'+token.slice(0,16)+'.opening',String(openingBalance));
    }
    prefix='codeblue.deposit.'+token.slice(0,16)+'.';buyPrefix='codeblue.buy.'+token.slice(0,16)+'.';
  }catch(_){return null;}
  let syncing=false, timer=0;
  function later(ms){
    if(!timer)timer=setTimeout(()=>{timer=0;flush();},ms);
  }
  async function flush() {
    if(syncing)return;
    syncing=true;
    try{
      const entries=[],purchases=[];
      for(let i=0;i<storage.length && entries.length<100;i++){
        const k=storage.key(i);
        if(k?.startsWith(prefix))entries.push({id:k.slice(prefix.length),total:Number(storage.getItem(k))});
        else if(k?.startsWith(buyPrefix)&&purchases.length<60)purchases.push(k.slice(buyPrefix.length));
      }
      const response=await fetch('/api/wallet',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({deposits:entries,purchases})});
      if(!response.ok)throw Error('Wallet unavailable');
      const {balance,bought=[]}=await response.json();
      if(!Number.isSafeInteger(balance))throw Error('Invalid wallet balance');
      for(const entry of entries){
        if(Number(storage.getItem(prefix+entry.id))===entry.total)storage.removeItem(prefix+entry.id);
      }
      // The server's answer is final for each purchase it was sent.
      for(const item of purchases)storage.removeItem(buyPrefix+item);
      // A newer deposit can be pending while the request is in flight.
      if(Object.keys(storage).some(k=>k.startsWith(prefix)||k.startsWith(buyPrefix)))later(100);
      else onBalance(balance,bought);
    }catch(_){later(6500);}
    finally{syncing=false;}
  }
  window.addEventListener('online',()=>later(0));
  window.addEventListener('focus',()=>later(0));
  later(0);
  return {
    record(id,total){
      try{storage.setItem(prefix+id,String(total));later(300);}catch(_){}
    },
    buy(item){
      try{storage.setItem(buyPrefix+item,'1');later(100);}catch(_){}
    },
    flush
  };
};
