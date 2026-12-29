// Optional localhost launcher for users migrating from the previous desktop version.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const port = Number(process.env.LORECARD_PORT || 4789);
const host = '127.0.0.1';
const base = 'http://' + host + ':' + port;
const files = new Map([
  ['index.html','text/html; charset=utf-8'],
  ['app.js','text/javascript; charset=utf-8'],
  ['model.js','text/javascript; charset=utf-8'],
  ['style.css','text/css; charset=utf-8'],
  ['assets/lorecard.svg','image/svg+xml'],
  ...['mechanic','radio','surveyor'].map(name=>['assets/'+name+'.webp','image/webp'])
]);
const server = http.createServer((req,res)=>{
  const file = req.url.split('?')[0].slice(1) || 'index.html';
  if (!files.has(file) || !['GET','HEAD'].includes(req.method)) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(__dirname,file),(err,data)=>{
    if (err) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type':files.get(file),'Cache-Control':'no-store'});
    res.end(data);
  });
});
server.on('error', err=>{
  console.error(err.code==='EADDRINUSE' ? '連接埠已被使用，請先關閉舊版 Lorecard 啟動視窗後再試。' : err.message);
  process.exitCode=1;
});
server.listen(port,host,()=>{
  console.log('Lorecard 本機版已啟動。關閉此視窗即可停止服務。\n'+base);
  if(process.platform==='win32' && !process.argv.includes('--no-open')) {
    const open=spawn('explorer.exe',[base],{windowsHide:true,stdio:'ignore'});
    open.on('error',()=>console.log('請在瀏覽器開啟上列網址。'));
    open.unref();
  }
});
