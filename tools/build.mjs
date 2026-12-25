import fs from 'node:fs';
import vm from 'node:vm';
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
fs.rmSync('dist',{force:true,recursive:true});fs.cpSync('public','dist',{recursive:true});
if(c.firebase){
 fs.writeFileSync('dist/config.js','const CONFIG = '+JSON.stringify(c,null,1)+';\n');
 fs.unlinkSync('dist/samples.js');
 const file='dist/index.html';
 fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('<script src="samples.js"></script>',''))
}
console.log(c.firebase?'Connected edition built.':'Practice edition built. Do not deploy this preview.');
