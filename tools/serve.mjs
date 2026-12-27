import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fetchLiveState, resolveRouteMeta, injectSeoHead, renderDynamicOgPng, buildSitemapXml, buildRobotsTxt } from './seo.mjs';

const idx=process.argv.indexOf('--port');
const port=Number(process.env.PORT||(idx>=0&&process.argv[idx+1])||3000);
const base=path.resolve('public');
const mime={
 '.html':'text/html; charset=utf-8',
 '.js':'text/javascript; charset=utf-8',
 '.css':'text/css',
 '.ttf':'font/ttf',
 '.svg':'image/svg+xml',
 '.png':'image/png',
 '.jpg':'image/jpeg',
 '.jpeg':'image/jpeg',
 '.webp':'image/webp',
 '.xml':'application/xml; charset=utf-8',
 '.json':'application/json; charset=utf-8',
 '.txt':'text/plain; charset=utf-8',
 '.pdf':'application/pdf'
};

let stateCache={at:0,data:null,pending:null};
const ogCache=new Map();

async function getState(force=false){
 const now=Date.now();
 if(!force&&stateCache.data&&now-stateCache.at<20000)return stateCache.data;
 if(!force&&stateCache.pending)return stateCache.pending;
 stateCache.pending=fetchLiveState().then(d=>{
  stateCache={at:Date.now(),data:d,pending:null};
  ogCache.clear();
  return d;
 }).catch(e=>{
  stateCache.pending=null;
  if(stateCache.data)return stateCache.data;
  throw e;
 });
 return stateCache.pending;
}

function resolveRequestOrigin(req,state){
 const xfProto=String(req.headers['x-forwarded-proto']||'').split(',')[0].trim().toLowerCase();
 const host=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim();
 const configured=state?.edition?.settings?.seo?.siteUrl;
 if(xfProto==='https'&&host&&!/^(localhost|127\.0\.0\.1)(:|$)/i.test(host)){
  return 'https://'+host;
 }
 if(host&&!/^(localhost|127\.0\.0\.1)(:|$)/i.test(host)&&host.includes('.')){
  return 'https://'+host;
 }
 if(configured&&/^https:\/\/[^/\s]+/i.test(configured)){
  return configured.replace(/\/+$/,'');
 }
 return 'https://gen-lang-client-0268159249.web.app';
}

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

function isSpaRoute(p){
 if(p==='/')return true;
 if(/\.[a-z0-9]{1,8}$/i.test(p))return false;
 return true;
}

http.createServer(async(req,res)=>{
 try{
  const urlObj=new URL(req.url,'http://localhost');
  const p=decodeURIComponent(urlObj.pathname);
  const fresh=urlObj.searchParams.get('fresh')==='1';

  if(p==='/config.js'){
   const body=localConfig();
   if(body!==null){
    res.setHeader('Content-Type',mime['.js']);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    res.end(body);return;
   }
  }

  if(p==='/sitemap.xml'){
   const state=await getState(fresh);
   const origin=resolveRequestOrigin(req,state);
   res.setHeader('Content-Type',mime['.xml']);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
   res.end(buildSitemapXml(state,origin));return;
  }

  if(p==='/robots.txt'){
   const state=await getState(fresh);
   const origin=resolveRequestOrigin(req,state);
   res.setHeader('Content-Type',mime['.txt']);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
   res.end(buildRobotsTxt(origin));return;
  }

  if(p.startsWith('/og/')&&p.endsWith('.png')&&!p.slice(4).includes('/')){
   const fname=p.slice(4);
   const state=await getState(fresh);
   const cacheKey=fname+'|'+stateCache.at;
   let buf=ogCache.get(cacheKey);
   if(!buf){
    buf=await renderDynamicOgPng(fname,state);
    if(buf)ogCache.set(cacheKey,buf);
   }
   if(buf){
    res.setHeader('Content-Type',mime['.png']);res.setHeader('Cache-Control','public, max-age=60');res.setHeader('X-Content-Type-Options','nosniff');
    res.end(buf);return;
   }
  }

  const staticIndex=path.resolve(base,'.'+p.replace(/\/+$/,''),'index.html');
  if(p!=='/'&&staticIndex.startsWith(base+path.sep)&&fs.existsSync(staticIndex)&&fs.realpathSync(staticIndex).startsWith(base+path.sep)&&fs.statSync(staticIndex).isFile()){
   res.setHeader('Content-Type',mime['.html']);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
   fs.createReadStream(staticIndex).pipe(res);return;
  }

  if(isSpaRoute(p)){
   const state=await getState(fresh);
   const origin=resolveRequestOrigin(req,state);
   const baseHtml=fs.readFileSync(path.join(base,'index.html'),'utf8');
   const meta=resolveRouteMeta(p,state,origin);
   const html=injectSeoHead(baseHtml,meta);
   res.setHeader('Content-Type',mime['.html']);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
   res.end(html);return;
  }

  const f=path.resolve(base,'.'+p);
  if(!f.startsWith(base+path.sep)||!fs.realpathSync(f).startsWith(base+path.sep)||!fs.statSync(f).isFile())throw Error();
  res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  fs.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end('Not found')}
}).listen(port,'0.0.0.0',()=>console.log('Rebirth Worship | http://localhost:'+port));
