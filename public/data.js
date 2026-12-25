const demo=CONFIG.firebase===null;
const OWNER='rebirth.worshippers@gmail.com';
const MAIL=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(CONFIG.newsletter);
const clone=x=>JSON.parse(JSON.stringify(x));
const slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
function today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Regina'}).format(new Date())}
function valid(data){
 if(!data||!data.settings)throw Error('Use a Rebirth content backup.');
 const s=data.settings,sections=['music','gatherings','seeds','about'];
 for(const key of ['nav','order'])if(!Array.isArray(s[key])||[...s[key]].sort().join()!==[...sections].sort().join())throw Error('Check section order.');
 if(!Array.isArray(s.hidden)||!s.labels||sections.some(k=>!s.labels[k]))throw Error('Check navigation.');
 if(!s.headline||!s.tagline||!s.email||!/^[^@\s?]+@[^@\s?]+\.[^@\s?]+$/.test(s.email)||s.social&&!https(s.social))throw Error('Check the site headline and contact details.');
 if(s.youtube&&!isYT(s.youtube))throw Error('Enter a secure YouTube video URL.');
 let months=new Set();
 for(const k of ['music','gatherings','seeds']){
 const ids=new Set();if(!Array.isArray(data[k]))throw Error('Missing '+k);
 for(const x of data[k]){
 if(!x.id||!/^[-a-z0-9]{1,80}$/.test(x.id)||ids.has(x.id)||!x.title?.trim()||!/^\d{4}-\d\d-\d\d$/.test(x.date)||isNaN(Date.parse(x.date)))throw Error('Check the title, slug and date in '+k);
 ids.add(x.id);
 for(const f of ['url','cover','video'])if(x[f]&&!https(x[f]))throw Error('Only HTTPS links are supported.');
 if(k==='music'&&!artURL(x))throw Error('Upload a release cover or supply a direct HTTPS image link.');
 if(k==='music'&&(!x.url||!x.artist))throw Error('Give each release an artist and a listening link.');
 if(k==='gatherings'&&(!x.venue||!/^\d\d:\d\d$/.test(x.time)))throw Error('Add a gathering time and venue.');
 if(k==='seeds'){
 if(!x.author?.trim()||!x.summary?.trim()||!x.html||!readLetter(x.html).blocks.length||x.html.length>32000)throw Error('An issue needs a byline, summary and up to 32,000 characters of article HTML.');
 if(x.send){
 if(!/^\d{4}-\d\d-\d\d$/.test(x.send)||isNaN(Date.parse(x.send)))throw Error('Check the mailing date.');
 const m=x.send.slice(0,7);
 if(months.has(m))throw Error('Only one mailing can be scheduled per month. Check '+m+'.');
 months.add(m)
 }
 }
 }
 }
 if(new TextEncoder().encode(JSON.stringify(data)).length>750000)throw Error('Archive old entries before saving. This edition is limited to 750 KB.');
 return data
}
const OperationType={CREATE:'create',UPDATE:'update',DELETE:'delete',LIST:'list',GET:'get',WRITE:'write'};
let live=clone(demo?{...BASE,...SAMPLE}:BASE),draft=null,historyList=[],revision=0,active=false,ready=false,authUser=null,problem='';
const DB=(()=>{
 let db,auth,F,A,userOK=false;
 const key='rw-1224-v1';
 function local(){try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return {}}}
 function doc(k){return F.doc(db,'edition',k)}
 function body(s){return s.exists()?JSON.parse(s.data().body):null}
 function handleFirestoreError(error,operationType,path){
  const u=auth?.currentUser;
  const errInfo={
   error:error instanceof Error?error.message:String(error),
   authInfo:{
    userId:u?.uid,
    email:u?.email,
    emailVerified:u?.emailVerified,
    isAnonymous:u?.isAnonymous,
    tenantId:u?.tenantId,
    providerInfo:u?.providerData?.map(p=>({providerId:p.providerId,email:p.email}))||[]
   },
   operationType,
   path
  };
  console.error('Firestore Error: ',JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
 }
 async function testConnection(){
  try{
   await F.getDocFromServer(F.doc(db,'test','connection'));
  }catch(error){
   if(error instanceof Error&&error.message.includes('the client is offline')){
    console.error('Please check your Firebase configuration.');
   }
  }
 }
 async function init(){
 if(demo){let l=local();if(l.live)live=valid(l.live);ready=true;return}
 if(!CONFIG.firebase?.projectId||!CONFIG.firebase?.apiKey)throw Error('Firebase configuration is incomplete.');
 const cdn='https://www.gstatic.com/firebasejs/13.5.1/';
 const [app,fire,au]=await Promise.all(['app','firestore','auth'].map(x=>import(cdn+'firebase-'+x+'.js')));
 F=fire;A=au;let instance=app.initializeApp(CONFIG.firebase);
 db=CONFIG.firebase.firestoreDatabaseId?F.getFirestore(instance,CONFIG.firebase.firestoreDatabaseId):F.getFirestore(instance);
 auth=A.getAuth(instance);auth.languageCode='en';
 await A.setPersistence(auth,A.browserSessionPersistence);
 await testConnection();
 let snap;
 try{snap=await F.getDocFromServer(doc('public'))}catch(e){handleFirestoreError(e,OperationType.GET,'edition/public')}
 if(snap.exists())live=valid(body(snap));
 ready=true;
 A.onAuthStateChanged(auth,async u=>{
  userOK=false;authUser=null;
  try{
   if(u){
    const token=await A.getIdTokenResult(u);
    if(u.emailVerified&&u.email===OWNER&&token.signInProvider==='google.com'){userOK=true;authUser=u}
    else{await A.signOut(auth);notify('Use the authorized Rebirth Google account.')}
   }
  }catch(e){notify('Please sign in again.')}
  if(!userOK){if(preview&&!isStudio())location.hash='#/studio';draft=null;active=false;historyList=[];editing=null;touched=dirty=false;preview=false;if($('#pop').open)$('#pop').close()}
  if(isStudio()||route()[0]==='identity')render()
 })
 }
 async function login(){
 if(!ready)throw Error('Check Firebase configuration and reload.');
 if(demo){userOK=true;return}
 const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account',login_hint:OWNER});
 await A.signInWithPopup(auth,provider)
 }
 async function logout(){userOK=false;draft=null;active=false;authUser=null;historyList=[];if(!demo)await A.signOut(auth)}
 async function open(){
 if(!userOK)throw Error('Sign in first.');
 if(demo){const l=local();draft=clone(l.draft||live);revision=l.revision||0;historyList=l.history||[]}
 else{
 let d,h;
 try{d=await F.getDocFromServer(doc('draft'))}catch(e){handleFirestoreError(e,OperationType.GET,'edition/draft')}
 try{h=await F.getDocs(F.query(F.collection(db,'history'),F.orderBy('at','desc'),F.limit(8)))}catch(e){handleFirestoreError(e,OperationType.LIST,'history')}
 if(!userOK)return;
 draft=valid(body(d)||clone(live));revision=d.data()?.revision||0;historyList=h.docs.map(x=>({id:x.id,at:x.data().at.toDate().toISOString()}))
 }
 active=true
 }
 async function write(publish){
 if(!userOK||!active)throw Error('Sign in again.');
 const data=clone(valid(draft));
 for(const x of data.seeds){x.html=letterMarkup(x.html);x.blocks=readLetter(x.html).blocks}
 valid(data);
 const body=JSON.stringify(data),next=revision+1,conflict=()=>{throw Error('A newer draft exists. Export your changes, then reload before continuing.')};
 if(demo){
 const l=local();if((l.revision||0)!==revision)conflict();
 if(publish){l.history=[{at:new Date().toISOString(),value:clone(live)},...(l.history||[])].slice(0,5);l.live=data}
 l.draft=data;l.revision=next;localStorage.setItem(key,JSON.stringify(l));historyList=l.history||[]
 }else{
 try{
 await F.runTransaction(db,async tx=>{
 const saved=await tx.get(doc('draft'));if((saved.data()?.revision||0)!==revision)conflict();
 let current=publish?await tx.get(doc('public')):null;
 const row={revision:next,body,at:F.serverTimestamp()};
 tx.set(doc('draft'),row);
 if(publish){
 if(current.exists())tx.set(F.doc(F.collection(db,'history')),{...current.data(),at:F.serverTimestamp()});
 tx.set(doc('public'),row)
 }
 })
 }catch(e){if(e?.message?.startsWith('A newer draft exists'))throw e;handleFirestoreError(e,OperationType.WRITE,publish?'edition/public':'edition/draft')}
 }
 revision=next;if(publish)live=data
 }
 async function restore(i){
 if(!userOK)throw Error('Sign in again.');
 if(demo)return clone(historyList[i].value);
 const id=historyList[i].id;
 try{return valid(body(await F.getDocFromServer(F.doc(db,'history',id))))}catch(e){handleFirestoreError(e,OperationType.GET,'history/'+id)}
 }
 return {init,login,logout,open,write,restore,allowed:()=>userOK}
})();
