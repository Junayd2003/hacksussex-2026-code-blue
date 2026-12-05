// A browser holds its own private player key. The local server stores only its hash.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function deposit(directory, key, entries) {
  if (!/^[a-f0-9]{64}$/.test(key) || !Array.isArray(entries) || entries.length > 128) throw new RangeError('Invalid wallet');
  if (entries.some(e => !e || !(e.id === 'opening' || /^[a-f0-9-]{36}$/.test(e.id)) ||
    !Number.isSafeInteger(e.total) || e.total < 0 || e.total > 999999999)) throw new RangeError('Invalid deposit');

  fs.mkdirSync(directory, {recursive:true, mode:0o700});
  const file = path.join(directory,createHash('sha256').update(key).digest('hex')+'.json');
  let ledger = {balance:0, runs:{}};
  try { ledger=JSON.parse(fs.readFileSync(file,'utf8')); }
  catch (error) { if(error.code !== 'ENOENT')throw error; }
  let changed=false;
  for(const {id,total} of entries){
    const previous=ledger.runs[id]||0;
    if(total<=previous)continue;
    ledger.balance+=total-previous;
    ledger.runs[id]=total;
    changed=true;
  }
  if(changed){
    fs.writeFileSync(file+'.tmp',JSON.stringify(ledger),{mode:0o600});
    fs.renameSync(file+'.tmp', file);
  }
  return ledger.balance;
}

async function walletRequest(req,res,directory){
  const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
  if(req.method!=='POST')return reply(405,{});
  if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host)return reply(403,{});
  const token=req.headers.authorization || '';
  if(!/^Bearer [a-f0-9]{64}$/.test(token))return reply(401,{});
  try{
    let body='';
    for await(const chunk of req){body+=chunk;if(body.length>16384)return reply(413,{});}
    const entries=JSON.parse(body);
    reply(200,{balance:deposit(directory,token.slice(7),entries)});
  }catch(error){reply(error instanceof RangeError||error instanceof SyntaxError?400:500,{});}
}
module.exports={deposit,walletRequest};
