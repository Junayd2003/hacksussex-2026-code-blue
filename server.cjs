const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const {walletRequest}=require('./wallet.cjs');
// Every boot of the local server starts players fresh: a new boot id goes into the page, and wallets for this
// boot live in their own folder. Set CODE_BLUE_KEEP_PROGRESS=1 to keep progress across boots instead.
const keep=process.env.CODE_BLUE_KEEP_PROGRESS==='1';
const boot=keep?'keep':require('node:crypto').randomBytes(8).toString('hex');
const walletRoot=process.env.CODE_BLUE_PLAYERS || path.join(root,'.players');
const walletDirectory=keep?walletRoot:path.join(walletRoot,'boot-'+boot);
const port = Number(process.env.PORT) || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ttf': 'font/ttf', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
http.createServer((req, res) => {
  if(req.url==='/api/wallet'){walletRequest(req,res,walletDirectory);return;}
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); }
  catch { res.writeHead(400); res.end(); return; }
  if (file === root) file = path.join(root, 'index.html');
  const relative=path.relative(root,file);
  const publicFile=['index.html','style.css','core.js','course.js','scene.js','runner.js','game.js','locale.js','wallet.js','audio.js'].includes(relative) || /^assets\/[\w-]+\.(png|svg|ttf|webp)$/.test(relative) || /^assets\/audio\/[a-z0-9-]+\.(mp3|wav)$/.test(relative);
  if (!publicFile) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    if(relative==='index.html')data=Buffer.from(String(data).replace('<head>','<head>\n  <meta name="codeblue-boot" content="'+boot+'">'));
    const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' };
    if (relative.startsWith('assets/audio/')) {
      headers['Accept-Ranges'] = 'bytes';
      const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (match && (match[1] || match[2])) {
        const start = match[1] ? Number(match[1]) : Math.max(0, data.length - Number(match[2]));
        const end = match[1] && match[2] ? Math.min(Number(match[2]), data.length - 1) : data.length - 1;
        if (start > end) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + data.length }); res.end(); return;
        }
        res.writeHead(206, { ...headers, 'Content-Length': end-start+1, 'Content-Range': 'bytes '+start+'-'+end+'/'+data.length });
        res.end(data.subarray(start,end+1)); return;
      }
    }
    res.writeHead(200, { ...headers, 'Content-Length': data.length });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}/`;
  console.log(`CODE BLUE: Trauma Run → ${url}  (${keep?'keeping progress':'fresh start, boot '+boot})`);
  console.log(`Unlocked team demo → ${url}?playtest=1`);
});
