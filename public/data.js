const demo=CONFIG.firebase===null;
const OWNER='rebirth.worshippers@gmail.com';
const MAIL=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(CONFIG.newsletter);
const clone=x=>JSON.parse(JSON.stringify(x));
const slug=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
function today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Regina'}).format(new Date())}
function valid(data){
 if(!data||!data.settings)throw Error('Use a Rebirth content backup.');
 const s=data.settings,sections=['music','gatherings','seeds','about'];
 for(const key of ['nav','order'])if(!Array.isArray(s[key])||[...s[key]].sort().join()!==[...sections].sort().join())throw Error('Check section order.');
 if(!Array.isArray(s.hidden)||!s.labels||sections.some(k=>!s.labels[k]))throw Error('Check navigation.');
 if(!s.headline||!s.tagline||!s.email||!/^[^@\s?]+@[^@\s?]+\.[^@\s?]+$/.test(s.email)||s.social&&!https(s.social))throw Error('Check the site headline and contact details.');
 if(s.youtube&&!isYT(s.youtube))throw Error('Enter a secure YouTube video URL.');
 let months=new Set();
 if(s.seo){
  if(s.seo.siteUrl&&!https(s.seo.siteUrl))throw Error('Check the canonical site URL in Social Sharing & SEO.');
  if(s.seo.defaultImage&&!https(s.seo.defaultImage)&&!/^data:image\/(jpeg|png|webp);base64,/i.test(s.seo.defaultImage))throw Error('Custom sharing artwork must be an uploaded JPEG/PNG/WebP or HTTPS URL.');
 }
 if(s.homepage){
  const iv=Number(s.homepage.carouselInterval??5);
  const win=Number(s.homepage.eventWindowDays??30);
  if(!Number.isFinite(iv)||iv<2||iv>30)throw Error('Carousel interval must be between 2 and 30 seconds.');
  if(!Number.isFinite(win)||win<1||win>365)throw Error('Announcement visibility period must be between 1 and 365 days.');
 }
 for(const k of ['music','gatherings','seeds']){
 const ids=new Set();if(!Array.isArray(data[k]))throw Error('Missing '+k);
 for(const x of data[k]){
 if(!x.id||!/^[-a-z0-9]{1,80}$/.test(x.id)||ids.has(x.id)||!x.title?.trim()||!/^\d{4}-\d\d-\d\d$/.test(x.date)||isNaN(Date.parse(x.date)))throw Error('Check the title, slug and date in '+k);
 ids.add(x.id);
 for(const f of ['url','cover','video'])if(x[f]&&!https(x[f]))throw Error('Only HTTPS links are supported.');
 if(x.seoImage&&!https(x.seoImage)&&!/^data:image\/(jpeg|png|webp);base64,/i.test(x.seoImage))throw Error('Invalid SEO sharing image on '+k);
 if(k==='music'&&!artURL(x))throw Error('Upload a release cover or supply a direct HTTPS image link.');
 if(k==='music'&&(!x.url||!x.artist))throw Error('Give each release an artist and a listening link.');
 if(k==='gatherings'&&(!x.venue||!/^\d\d:\d\d$/.test(x.time)))throw Error('Add a gathering time and venue.');
 if(k==='gatherings'&&x.endDate&&(!/^\d{4}-\d\d-\d\d$/.test(x.endDate)||isNaN(Date.parse(x.endDate))||x.endDate<x.date))throw Error('Check gathering end date.');
 if(k==='gatherings'&&x.status&&!['published','draft','cancelled','archived'].includes(x.status))throw Error('Invalid gathering status.');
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
const SEEDS_DEFAULTS={
 EDITORIAL_ROLES:['Editor-in-Chief','Managing Editor','Associate Editor','Contributing Editor','Creative Director','Contributing Writer'],
 DEFAULT_GROUPS:[
  {id:'board',name:'Board of Directors',slug:'board',description:'Governance and stewardship for Rebirth Worship.',displayOrder:1,isPublic:true,isBuiltIn:true},
  {id:'council',name:'Rebirth Worship Council',slug:'council',description:'Pastoral and spiritual leadership guiding our fellowship.',displayOrder:2,isPublic:true,isBuiltIn:true},
  {id:'editorial',name:'Editorial team',slug:'editorial',description:'Editors, writers and curators shaping SEEDS.',displayOrder:3,isPublic:true,isBuiltIn:true},
  {id:'worship',name:'Worship team',slug:'worship',description:'Musicians and vocalists serving our gatherings.',displayOrder:4,isPublic:true,isBuiltIn:true},
  {id:'creative',name:'Creative and technical team',slug:'creative',description:'Visual design, production and sound.',displayOrder:5,isPublic:true,isBuiltIn:true}
 ],
 SECTION_ORDER:['masthead','header','editorTable','article','onRepeat','verseCarrying','contributor','credits','footer'],
 CONFIG:{
  masthead:'Varsity',
  nextIssueNumber:1,
  defaultEditorId:'',
  sectionOrder:['masthead','header','editorTable','article','onRepeat','verseCarrying','contributor','credits','footer'],
  hiddenSections:[],
  headings:{
   editorTable:"From the Editor’s Table",
   onRepeat:'On Repeat',
   verseCarrying:"A Verse I’m Carrying",
   contributor:'About the contributor',
   credits:'Editorial credits',
   archive:'Previous editions'
  },
  prompts:{
   article:"What would you like to share with us?\n\nSEEDS is an invitation to write about something you believe is worth sharing. It could be a teaching, a theological exploration, a personal experience, a testimony, a question you have been wrestling with or something you believe the Lord has placed on your heart.\n\nThere is no prescribed theme or expected conclusion. You are welcome to teach, encourage, challenge, reflect or simply share something you have come to understand.\n\nWrite in your own voice. Take the time and space you need to communicate it well.",
   onRepeat:'What song have you been listening to lately? Is there a particular sound, lyric or message that has stayed with you? Share the song with us and tell us why.',
   verseCarrying:'What Scripture have you been returning to lately? Perhaps it is a verse you have been reading, listening to, praying through or simply carrying with you. Share it with us and tell us what it means to you.'
  },
  customSections:[]
 },
 SEO:{
  siteName:'Rebirth Worship',
  siteUrl:'https://gen-lang-client-0268159249.web.app',
  defaultImageMode:'auto',
  defaultImage:'',
  homeTitle:'Rebirth Worship',
  homeDescription:'Worship. Fellowship. Community. A fellowship of believers in Regina, Saskatchewan. We that are born of God.',
  seedsTitle:'SEEDS by Rebirth Worship',
  seedsDescription:'Monthly Christian writing, Scripture reflection, music and fellowship from Rebirth Worship in Regina, Saskatchewan.',
  aboutTitle:'About Rebirth Worship',
  aboutDescription:'Rebirth Worship is a fellowship of believers in Regina, Saskatchewan gathered around Scripture, prayer and music. John 12:24.',
  boardTitle:'Board of Directors | Rebirth Worship',
  boardDescription:'Governance and stewardship for Rebirth Worship in Regina, Saskatchewan.',
  councilTitle:'Council & Leadership | Rebirth Worship',
  councilDescription:'Pastoral and spiritual leadership guiding Rebirth Worship in Regina, Saskatchewan.',
  editorialTitle:'SEEDS Editorial Team | Rebirth Worship',
  editorialDescription:'Editors, writers and curators shaping SEEDS by Rebirth Worship.',
  musicTitle:'Music | Rebirth Worship',
  musicDescription:'Recordings and live worship sessions from Rebirth Worship in Regina, Saskatchewan.',
  gatheringsTitle:'Gatherings | Rebirth Worship',
  gatheringsDescription:'In-person worship and Scripture gatherings with Rebirth Worship in Regina, Saskatchewan.'
 },
 HOMEPAGE:{
  marqueeEnabled:true,
  marqueeText:'We that are born of God • Rebirth Worship',
  marqueeSpeed:'Slow',
  marqueeDirection:'Right to left',
  carouselEnabled:true,
  carouselAuto:true,
  carouselInterval:5,
  eventAnnouncementEnabled:true,
  eventWindowDays:30,
  eventPrefix:'UPCOMING',
  eventSelection:'Automatic',
  featuredEventId:''
 }
};
let live=clone(demo?{...BASE,...SAMPLE}:BASE),draft=null,historyList=[],revision=0,active=false,ready=false,authUser=null,problem='';
let seedsIssues=[],seedsConfig=clone(SEEDS_DEFAULTS.CONFIG),seedsConfigRev=0,peopleGroups=clone(SEEDS_DEFAULTS.DEFAULT_GROUPS),peopleProfiles=[];
const DB=(()=>{
 let db,auth,F,A,userOK=false;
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
 async function loadPublicCollections(){
  const [issSnap,cfgSnap,grpSnap,profSnap]=await Promise.all([
   F.getDocs(F.query(F.collection(db,'seeds_issues'),F.where('status','==','published'),F.limit(100))).catch(()=>null),
   F.getDoc(F.doc(db,'seeds_config','settings')).catch(()=>null),
   F.getDocs(F.query(F.collection(db,'people_groups'),F.where('isPublic','==',true),F.limit(40))).catch(()=>null),
   F.getDocs(F.query(F.collection(db,'people_profiles'),F.where('isPublic','==',true),F.limit(100))).catch(()=>null)
  ]);
  if(issSnap){
   seedsIssues=issSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.issueNumber||0)-(a.issueNumber||0));
  }
  if(cfgSnap?.exists()){
   seedsConfig={...clone(SEEDS_DEFAULTS.CONFIG),...JSON.parse(cfgSnap.data().body)};
   seedsConfigRev=cfgSnap.data().revision||0;
  }
  if(grpSnap&&!grpSnap.empty){
   const loaded=grpSnap.docs.map(d=>JSON.parse(d.data().body));
   const map=new Map(SEEDS_DEFAULTS.DEFAULT_GROUPS.map(g=>[g.id,clone(g)]));
   for(const g of loaded)map.set(g.id,g);
   peopleGroups=[...map.values()].sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
  }
  if(profSnap){
   peopleProfiles=profSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
  }
 }
 async function init(){
 if(demo)return;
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
 await loadPublicCollections();
 ready=true;
 A.onAuthStateChanged(auth,async u=>{
  userOK=false;authUser=null;
  try{
   if(u){
    const token=await A.getIdTokenResult(u);
    if(u.emailVerified&&u.email===OWNER&&token.signInProvider==='google.com'){userOK=true;authUser=u}
    else{await A.signOut(auth);notify('Sorry, not authorised. Use the Rebirth Worship Google account.')}
   }
  }catch(e){notify('Please sign in again.')}
  if(!userOK){if(preview&&!isStudio())location.hash='#/studio';draft=null;active=false;historyList=[];editing=null;touched=dirty=false;preview=false;if($('#pop').open)$('#pop').close()}
  const rt=route()[0];
  if(isStudio()||rt==='identity'||(rt==='seeds'&&route()[1]==='publisher'))render()
 })
 }
 async function login(){
 if(demo||!ready)throw Error('Sorry, not authorised. Connect Firebase and reload.');
 const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account',login_hint:OWNER});
 await A.signInWithPopup(auth,provider)
 }
 async function logout(){userOK=false;draft=null;active=false;authUser=null;historyList=[];if(!demo&&auth)await A.signOut(auth)}
 async function open(){
 if(demo||!userOK)throw Error('Sorry, not authorised. Sign in with the Rebirth Worship Google account.');
 let d,h;
 try{d=await F.getDocFromServer(doc('draft'))}catch(e){handleFirestoreError(e,OperationType.GET,'edition/draft')}
 try{h=await F.getDocs(F.query(F.collection(db,'history'),F.orderBy('at','desc'),F.limit(8)))}catch(e){handleFirestoreError(e,OperationType.LIST,'history')}
 if(!userOK)return;
 draft=valid(body(d)||clone(live));revision=d.data()?.revision||0;historyList=h.docs.map(x=>({id:x.id,at:x.data().at.toDate().toISOString()}));
 active=true
 }
 async function write(publish){
 if(demo||!userOK||!active)throw Error('Sorry, not authorised. Sign in again.');
 const data=clone(valid(draft));
 for(const x of data.seeds){x.html=letterMarkup(x.html);x.blocks=readLetter(x.html).blocks}
 valid(data);
 const body=JSON.stringify(data),next=revision+1,conflict=()=>{throw Error('A newer draft exists. Export your changes, then reload before continuing.')};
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
 revision=next;if(publish)live=data
 }
 async function restore(i){
 if(demo||!userOK)throw Error('Sorry, not authorised. Sign in again.');
 const id=historyList[i].id;
 try{return valid(body(await F.getDocFromServer(F.doc(db,'history',id))))}catch(e){handleFirestoreError(e,OperationType.GET,'history/'+id)}
 }
 return {init,login,logout,open,write,restore,allowed:()=>!demo&&userOK,ctx:()=>({db,auth,F,A,handleFirestoreError,loadPublicCollections})}
})();

const SEEDS_DB=(()=>{
 function env(){const c=DB.ctx();if(!c.db)throw Error('Database not ready.');return c}
 function randToken(len=24){
  const b=new Uint8Array(len);crypto.getRandomValues(b);
  return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
 }
 async function loadAllAdmin(){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  let drafts=[],issues=[],subs=[],invites=[],revs=[],analytics={},groups=[],profiles=[],privates={},cfg=clone(seedsConfig);
  try{
   const [dSnap,iSnap,sSnap,invSnap,rSnap,aSnap,gSnap,pSnap,pvSnap,cSnap]=await Promise.all([
    F.getDocs(F.query(F.collection(db,'seeds_drafts'),F.limit(100))),
    F.getDocs(F.query(F.collection(db,'seeds_issues'),F.limit(150))),
    F.getDocs(F.query(F.collection(db,'seeds_submissions'),F.limit(100))),
    F.getDocs(F.query(F.collection(db,'seeds_invites'),F.limit(60))),
    F.getDocs(F.query(F.collection(db,'seeds_revisions'),F.limit(40))),
    F.getDocs(F.query(F.collection(db,'seeds_analytics'),F.limit(150))),
    F.getDocs(F.query(F.collection(db,'people_groups'),F.limit(50))),
    F.getDocs(F.query(F.collection(db,'people_profiles'),F.limit(150))),
    F.getDocs(F.query(F.collection(db,'people_private'),F.limit(150))),
    F.getDocFromServer(F.doc(db,'seeds_config','settings'))
   ]);
   drafts=dSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||''));
   issues=iSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.issueNumber||0)-(a.issueNumber||0));
   subs=sSnap.docs.map(d=>({id:d.id,status:d.data().status,inviteToken:d.data().inviteToken||'',...JSON.parse(d.data().body)})).sort((a,b)=>(b.submittedAt||'').localeCompare(a.submittedAt||''));
   invites=invSnap.docs.map(d=>d.data()).sort((a,b)=>String(b.expiresAt||'').localeCompare(String(a.expiresAt||'')));
   revs=rSnap.docs.map(d=>({id:d.id,...JSON.parse(d.data().body)})).sort((a,b)=>(b.savedAt||'').localeCompare(a.savedAt||''));
   for(const a of aSnap.docs)analytics[a.id]=a.data().views||0;
   const gMap=new Map(SEEDS_DEFAULTS.DEFAULT_GROUPS.map(g=>[g.id,clone(g)]));
   for(const g of gSnap.docs)gMap.set(g.id,JSON.parse(g.data().body));
   groups=[...gMap.values()].sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
   profiles=pSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
   for(const pv of pvSnap.docs)privates[pv.id]=JSON.parse(pv.data().body);
   if(cSnap.exists()){cfg={...clone(SEEDS_DEFAULTS.CONFIG),...JSON.parse(cSnap.data().body)};seedsConfig=cfg;seedsConfigRev=cSnap.data().revision||0}
   peopleGroups=groups;
  }catch(e){handleFirestoreError(e,OperationType.LIST,'seeds_publisher')}
  return {drafts,issues,subs,invites,revs,analytics,groups,profiles,privates,config:cfg}
 }
 async function saveDraft(item){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  const id=item.id;
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid draft ID.');
  const now=new Date().toISOString();
  const rec={...clone(item),updatedAt:now};
  const payload={id,status:rec.workflowStage||'draft',issueNumber:Number(rec.issueNumber||0),body:JSON.stringify(rec),at:F.serverTimestamp()};
  try{
   await F.setDoc(F.doc(db,'seeds_drafts',id),payload);
  }catch(e){handleFirestoreError(e,OperationType.WRITE,'seeds_drafts/'+id)}
  return rec
 }
 async function saveRevision(item,label='Snapshot'){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  const rid=(slug(item.id||'rev')+'-'+Date.now()).slice(0,120);
  const body=JSON.stringify({...clone(item),revLabel:label,savedAt:new Date().toISOString(),sourceId:item.id});
  try{
   await F.setDoc(F.doc(db,'seeds_revisions',rid),{id:rid,status:item.status||item.workflowStage||'draft',issueNumber:Number(item.issueNumber||0),body,at:F.serverTimestamp()});
  }catch(e){handleFirestoreError(e,OperationType.CREATE,'seeds_revisions/'+rid)}
 }
 async function deleteDraft(id){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  try{await F.deleteDoc(F.doc(db,'seeds_drafts',id))}catch(e){handleFirestoreError(e,OperationType.DELETE,'seeds_drafts/'+id)}
 }
 async function publishIssue(item,status='published'){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  const id=item.id;
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid issue slug/ID.');
  const now=new Date().toISOString();
  const rec={...clone(item),status,updatedAt:now,publishedAt:item.publishedAt||now};
  if(rec.article?.html)rec.article.blocks=readLetter(rec.article.html).blocks;
  const body=JSON.stringify(rec);
  if(new TextEncoder().encode(body).length>740000)throw Error('Issue exceeds 740 KB limit. Compress images or use HTTPS links.');
  try{
   await F.setDoc(F.doc(db,'seeds_issues',id),{id,status,issueNumber:Number(rec.issueNumber||0),body,at:F.serverTimestamp()});
   await saveRevision(rec,status==='published'?'Published':'Scheduled');
   await loadPublicCollections();
  }catch(e){if(!e?.message?.startsWith('Issue exceeds'))handleFirestoreError(e,OperationType.WRITE,'seeds_issues/'+id);else throw e}
  return rec
 }
 async function deleteIssue(id){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  try{await F.deleteDoc(F.doc(db,'seeds_issues',id));await loadPublicCollections()}catch(e){handleFirestoreError(e,OperationType.DELETE,'seeds_issues/'+id)}
 }
 async function saveConfig(cfg){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  const next=(seedsConfigRev||0)+1;
  const body=JSON.stringify(cfg);
  try{
   await F.setDoc(F.doc(db,'seeds_config','settings'),{revision:next,body,at:F.serverTimestamp()});
   seedsConfig=clone(cfg);seedsConfigRev=next;
  }catch(e){handleFirestoreError(e,OperationType.WRITE,'seeds_config/settings')}
 }
 async function createInvite(label,expiresAt,promptNote=''){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  const token=randToken(16);
  const row={token,label:String(label||'Contributor').slice(0,200),status:'active',expiresAt:String(expiresAt||'').slice(0,40),promptNote:String(promptNote||'').slice(0,2000),at:F.serverTimestamp()};
  try{await F.setDoc(F.doc(db,'seeds_invites',token),row)}catch(e){handleFirestoreError(e,OperationType.CREATE,'seeds_invites/'+token)}
  return token
 }
 async function setInviteStatus(inv,status){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  const row={token:inv.token,label:inv.label||'',status,expiresAt:inv.expiresAt||'',promptNote:inv.promptNote||'',at:F.serverTimestamp()};
  try{await F.setDoc(F.doc(db,'seeds_invites',inv.token),row)}catch(e){handleFirestoreError(e,OperationType.UPDATE,'seeds_invites/'+inv.token)}
 }
 async function getInvite(token){
  if(demo||!ready)return null;
  if(!/^[a-zA-Z0-9_-]{16,128}$/.test(token||''))return null;
  const {db,F}=env();
  try{
   const s=await F.getDocFromServer(F.doc(db,'seeds_invites',token));
   return s.exists()?s.data():null
  }catch{return null}
 }
 async function submitContribution(token,payload){
  if(demo||!ready)throw Error('Submission portal requires a live connection.');
  const {db,F,handleFirestoreError}=env();
  const id=('sub-'+slug(payload.title||'letter')+'-'+Date.now()).slice(0,120);
  const clean={...clone(payload),id,submittedAt:new Date().toISOString()};
  const body=JSON.stringify(clean);
  if(new TextEncoder().encode(body).length>740000)throw Error('Submission too large. Use smaller images or HTTPS links.');
  try{
   await F.setDoc(F.doc(db,'seeds_submissions',id),{id,status:'pending',inviteToken:token,issueNumber:0,body,at:F.serverTimestamp()});
  }catch(e){handleFirestoreError(e,OperationType.CREATE,'seeds_submissions/'+id)}
  return id
 }
 async function updateSubmissionStatus(sub,status){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError}=env();
  const clean={...clone(sub),status};
  delete clean.id;delete clean.inviteToken;
  try{
   await F.setDoc(F.doc(db,'seeds_submissions',sub.id),{id:sub.id,status,inviteToken:sub.inviteToken||'',issueNumber:0,body:JSON.stringify(clean),at:F.serverTimestamp()});
  }catch(e){handleFirestoreError(e,OperationType.UPDATE,'seeds_submissions/'+sub.id)}
 }
 async function savePerson(pub,priv){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  const id=pub.id;
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid profile ID.');
  const cleanPub={...clone(pub)};
  cleanPub.publicEmail=priv.showEmail&&priv.email?priv.email:'';
  cleanPub.publicPhone=priv.showPhone&&priv.phone?priv.phone:'';
  const publicFlag=Boolean(cleanPub.isPublic&&cleanPub.active);
  try{
   await Promise.all([
    F.setDoc(F.doc(db,'people_profiles',id),{id,isPublic:publicFlag,active:Boolean(cleanPub.active),body:JSON.stringify(cleanPub),at:F.serverTimestamp()}),
    F.setDoc(F.doc(db,'people_private',id),{id,body:JSON.stringify({...clone(priv),id}),at:F.serverTimestamp()})
   ]);
   await loadPublicCollections();
  }catch(e){handleFirestoreError(e,OperationType.WRITE,'people_profiles/'+id)}
 }
 async function deletePerson(id){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  try{
   await Promise.all([F.deleteDoc(F.doc(db,'people_profiles',id)),F.deleteDoc(F.doc(db,'people_private',id))]);
   await loadPublicCollections();
  }catch(e){handleFirestoreError(e,OperationType.DELETE,'people_profiles/'+id)}
 }
 async function saveGroup(g){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(g.id))throw Error('Invalid group ID.');
  try{
   await F.setDoc(F.doc(db,'people_groups',g.id),{id:g.id,isPublic:Boolean(g.isPublic),active:true,body:JSON.stringify(g),at:F.serverTimestamp()});
   await loadPublicCollections();
  }catch(e){handleFirestoreError(e,OperationType.WRITE,'people_groups/'+g.id)}
 }
 async function deleteGroup(id){
  if(!DB.allowed())throw Error('Sorry, not authorised.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  try{await F.deleteDoc(F.doc(db,'people_groups',id));await loadPublicCollections()}catch(e){handleFirestoreError(e,OperationType.DELETE,'people_groups/'+id)}
 }
 async function recordView(id){
  if(demo||!ready||!/^[a-zA-Z0-9_-]{1,128}$/.test(id||''))return;
  const {db,F}=env();
  try{
   const ref=F.doc(db,'seeds_analytics',id);
   await F.runTransaction(db,async tx=>{
    const s=await tx.get(ref);
    const v=s.exists()?(s.data().views||0)+1:1;
    tx.set(ref,{views:v,at:F.serverTimestamp()});
   });
  }catch{}
 }
 return {loadAllAdmin,saveDraft,saveRevision,deleteDraft,publishIssue,deleteIssue,saveConfig,createInvite,setInviteStatus,getInvite,submitContribution,updateSubmissionStatus,savePerson,deletePerson,saveGroup,deleteGroup,recordView}
})();

const MailAdmin=(()=>{
 async function call(op,payload={}){
  if(!MAIL)throw Error('Mailing service is not connected in public/config.js.');
  if(!DB.allowed()||!authUser)throw Error('Sign in with the Rebirth Worship Google account.');
  const idToken=await authUser.getIdToken();
  const res=await fetch(CONFIG.newsletter.trim(),{method:'POST',mode:'cors',redirect:'follow',cache:'no-store',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'admin',op,idToken,...payload})});
  const text=await res.text();
  if(/^\s*</.test(text))throw Error('Apps Script returned an HTML page instead of JSON. Ensure the Web App is deployed with Execute as: Me and Who has access: Anyone, and that your /exec URL is current.');
  let json;try{json=JSON.parse(text)}catch{throw Error('Unexpected response from Apps Script.')}
  if(!json.ok)throw Error(json.error||'Mailing request failed.');
  return json
 }
 return {call}
})();
