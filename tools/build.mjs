import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fetchLiveState, generateStaticSiteFiles, renderDynamicOgPng } from './seo.mjs';

const c=vm.runInNewContext(fs.readFileSync('public/config.js','utf8')+'\nCONFIG');
if(!c.firebase&&fs.existsSync('firebase-applet-config.json')){
 const fc=JSON.parse(fs.readFileSync('firebase-applet-config.json','utf8'));
 if(fc.projectId&&fc.apiKey&&fc.authDomain&&fc.appId){
  c.firebase={apiKey:fc.apiKey,authDomain:fc.authDomain,projectId:fc.projectId,appId:fc.appId};
  if(fc.messagingSenderId)c.firebase.messagingSenderId=fc.messagingSenderId;
  if(fc.firestoreDatabaseId)c.firebase.firestoreDatabaseId=fc.firestoreDatabaseId;
 }
}
const production=process.argv.includes('--production');
if(production&&(!c.firebase?.projectId||!c.firebase?.apiKey||!c.firebase?.authDomain||!c.firebase?.appId))throw Error('Configure public/config.js or firebase-applet-config.json before deploying.');
if(production&&process.env.GCLOUD_PROJECT&&process.env.GCLOUD_PROJECT!==c.firebase.projectId)throw Error('The Firebase CLI project and config must match.');
if(c.newsletter&&!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(c.newsletter))throw Error('Expected the Apps Script /exec URL.');

const state=await fetchLiveState();
const corePngs=['home.png','seeds.png','about.png','board.png','council.png','editorial.png','music.png','gatherings.png','apple-touch-icon.png','favicon-32.png'];
fs.mkdirSync('public/og',{recursive:true});
for(const f of corePngs){
 const buf=await renderDynamicOgPng(f,state);
 if(buf)fs.writeFileSync(path.join('public/og',f),buf);
}

fs.rmSync('dist',{force:true,recursive:true});
fs.cpSync('public','dist',{recursive:true});
if(c.firebase){
 fs.writeFileSync('dist/config.js','const CONFIG = '+JSON.stringify(c,null,1)+';\n');
 if(fs.existsSync('dist/samples.js'))fs.unlinkSync('dist/samples.js');
 const file='dist/index.html';
 fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('<script src="samples.js"></script>',''));
}

const rawSiteUrl=state.edition?.settings?.seo?.siteUrl;
const siteOrigin=(/^https:\/\/[^/\s]+/i.test(rawSiteUrl||'')?rawSiteUrl:c.firebase?.projectId?`https://${c.firebase.projectId}.web.app`:'https://gen-lang-client-0268159249.web.app').replace(/\/+$/,'');
await generateStaticSiteFiles('dist',state,siteOrigin);

console.log((c.firebase?'Connected edition built':'Practice edition built. Do not deploy this preview')+' (OG & SEO generated for '+siteOrigin+').');
