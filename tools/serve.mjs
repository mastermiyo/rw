import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const idx=process.argv.indexOf('--port');
const port=Number(process.env.PORT||(idx>=0&&process.argv[idx+1])||3000);
const base=path.resolve('public');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.ttf':'font/ttf','.svg':'image/svg+xml','.txt':'text/plain','.pdf':'application/pdf'};
function localConfig(){
 try{
  const raw=fs.readFileSync(path.join(base,'config.js'),'utf8');
  const c=vm.runInNewContext(raw+'\nCONFIG');
  if(!c.firebase&&fs.existsSync('firebase-applet-config.json')){
   const fc=JSON.parse(fs.readFileSync('firebase-applet-config.json','utf8'));
   if(fc.projectId&&fc.apiKey&&fc.authDomain&&fc.appId){
    const fb={apiKey:fc.apiKey,authDomain:fc.authDomain,projectId:fc.projectId,appId:fc.appId};
    if(fc.messagingSenderId)fb.messagingSenderId=fc.messagingSenderId;
    if(fc.firestoreDatabaseId)fb.firestoreDatabaseId=fc.firestoreDatabaseId;
    return 'const CONFIG = '+JSON.stringify({firebase:fb,newsletter:c.newsletter||''},null,1)+';\n';
   }
  }
  return raw;
 }catch{return null}
}
http.createServer((req,res)=>{
 try{
 const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(p==='/config.js'){
  const body=localConfig();
  if(body!==null){
   res.setHeader('Content-Type',mime['.js']);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
   res.end(body);return;
  }
 }
 const f=path.resolve(base,'.'+(p==='/'?'/index.html':p));
 if(!f.startsWith(base+path.sep)||!fs.realpathSync(f).startsWith(base+path.sep)||!fs.statSync(f).isFile())throw Error();
 res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 fs.createReadStream(f).pipe(res)
 }catch{res.writeHead(404);res.end('Not found')}
}).listen(port,'0.0.0.0',()=>console.log('Rebirth Worship | http://localhost:'+port));
