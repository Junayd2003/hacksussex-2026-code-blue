const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const {walletRequest}=require('./wallet.cjs');
const walletDirectory=process.env.CODE_BLUE_PLAYERS || path.join(root,'.players');
const port = Number(process.env.PORT) || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ttf': 'font/ttf', '.webp': 'image/webp' };
http.createServer((req, res) => {
  if(req.url==='/api/wallet'){walletRequest(req,res,walletDirectory);return;}
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); }
  catch { res.writeHead(400); res.end(); return; }
  if (file === root) file = path.join(root, 'index.html');
  const relative=path.relative(root,file);
  const publicFile=['index.html','style.css','core.js','course.js','scene.js','runner.js','game.js','locale.js','wallet.js'].includes(relative) || /^assets\/[\w-]+\.(png|svg|ttf|webp)$/.test(relative);
  if (!publicFile) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`CODE BLUE: Neon Run → http://127.0.0.1:${port}`));
