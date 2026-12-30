const demo=CONFIG.firebase===null;
const OWNER='rebirth.worshippers@gmail.com';
const MAIL=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(CONFIG.newsletter);
const clone=x=>JSON.parse(JSON.stringify(x));
const slug=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
function today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Regina'}).format(new Date())}
function councilProfile(p){
 if(!Array.isArray(p.groups)||!p.groups.includes('board'))return p;
 const roles={...p.groupRoles};
 roles.council=roles.council||roles.board||p.role||'';
 delete roles.board;
 return {...p,groups:[...new Set(p.groups.map(id=>id==='board'?'council':id))],groupRoles:roles};
}
function valid(data){
 if(!data||!data.settings)throw Error('Use a Rebirth content backup.');
 const s=data.settings,sections=['music','gatherings','seeds','about'];
 if((s.aboutVersion||0)<BASE.settings.aboutVersion)Object.assign(s,{intro:BASE.settings.intro,about:BASE.settings.about,aboutVersion:BASE.settings.aboutVersion});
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
  {id:'members',name:'Members',slug:'members',description:'',displayOrder:2,isPublic:true,isBuiltIn:true},
  {id:'council',name:'Rebirth Worship Council',slug:'council',description:'Meet the people who lead each office at Rebirth Worship.',displayOrder:1,isPublic:true,isBuiltIn:true},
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
  aboutDescription:'Rebirth Worship is an Afro-Canadian Christian fellowship in Regina, Saskatchewan. We build community through worship.',
  councilTitle:'Council | Rebirth Worship',
  councilDescription:'Meet the people who lead each office at Rebirth Worship in Regina.',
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
let seedsIssues=[],seedsConfig=clone(SEEDS_DEFAULTS.CONFIG),seedsConfigRev=0,peopleGroups=clone(SEEDS_DEFAULTS.DEFAULT_GROUPS),peopleProfiles=[],seedsContributors=[];
const DB=(()=>{
 let db,auth,F,A,userOK=false,authRole=null,authRecord=null;
 function doc(k){return F.doc(db,'edition',k)}
 function body(s){return s.exists()?JSON.parse(s.data().body):null}
 function normEmail(e){return String(e||'').trim().toLowerCase()}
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
 const publishedQuery=()=>F.query(F.collection(db,'seeds_issues'),F.where('status','==','published'));
 function acceptPublished(snapshot){
  seedsIssues=snapshot.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.issueNumber||0)-(a.issueNumber||0));
 }
 function watchPublished(onChange){
  if(!db||!F?.onSnapshot)return;
  return F.onSnapshot(publishedQuery(),snapshot=>{
   acceptPublished(snapshot);
   onChange();
  },()=>console.warn('SEEDS live updates unavailable. Keeping the last published posts.'));
 }
 async function loadPublicCollections(){
  const [issSnap,cfgSnap,grpSnap,profSnap,contribSnap]=await Promise.all([
   F.getDocs(publishedQuery()).catch(()=>null),
   F.getDoc(F.doc(db,'seeds_config','settings')).catch(()=>null),
   F.getDocs(F.query(F.collection(db,'people_groups'),F.where('isPublic','==',true),F.limit(40))).catch(()=>null),
   F.getDocs(F.query(F.collection(db,'people_profiles'),F.where('isPublic','==',true))).catch(()=>null),
   F.getDocs(F.query(F.collection(db,'seeds_contributors'),F.where('isPublic','==',true),F.limit(100))).catch(()=>null)
  ]);
  if(issSnap)acceptPublished(issSnap);
  if(cfgSnap?.exists()){
   seedsConfig={...clone(SEEDS_DEFAULTS.CONFIG),...JSON.parse(cfgSnap.data().body)};
   seedsConfigRev=cfgSnap.data().revision||0;
  }
  if(grpSnap&&!grpSnap.empty){
   const loaded=grpSnap.docs.map(d=>JSON.parse(d.data().body));
   const map=new Map(SEEDS_DEFAULTS.DEFAULT_GROUPS.map(g=>[g.id,clone(g)]));
   for(const g of loaded)if(g.id!=='board')map.set(g.id,g);
   peopleGroups=[...map.values()].sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
  }
  if(profSnap){
   peopleProfiles=profSnap.docs.map(d=>councilProfile(JSON.parse(d.data().body))).sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
  }
  if(contribSnap){
   seedsContributors=contribSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
  }
 }
 async function resolveRole(u){
  if(!u||!u.emailVerified)return {role:null,record:null};
  const token=await A.getIdTokenResult(u);
  if(token.signInProvider!=='google.com')return {role:null,record:null};
  const em=normEmail(u.email);
  if(!em)return {role:null,record:null};
  if(em===OWNER)return {role:'owner',record:{email:OWNER,name:u.displayName||'Rebirth Worship (Owner)',role:'owner',status:'active'}};
  try{
   const s=await F.getDocFromServer(F.doc(db,'seeds_admins',em));
   if(s.exists()){
    const d=s.data();
    if(d.status==='active'&&d.role==='managing_editor')return {role:'managing_editor',record:{...d,email:em}};
   }
  }catch{}
  return {role:null,record:null};
 }
 async function init(){
  if(demo)return;
  if(!CONFIG.firebase?.projectId||!CONFIG.firebase?.apiKey)throw Error('Firebase configuration is incomplete.');
  const cdn='https://www.gstatic.com/firebasejs/13.5.1/';
  const [app,fire,au]=await Promise.all(['app','firestore','auth'].map(x=>import(cdn+'firebase-'+x+'.js')));
  F=fire;A=au;let instance=app.initializeApp(CONFIG.firebase);
  db=CONFIG.firebase.firestoreDatabaseId?F.getFirestore(instance,CONFIG.firebase.firestoreDatabaseId):F.getFirestore(instance);
  auth=A.getAuth(instance);auth.languageCode='en';
  // Public data does not depend on a Studio session.
  const [snap]=await Promise.all([
   F.getDocFromServer(doc('public')).catch(e=>handleFirestoreError(e,OperationType.GET,'edition/public')),
   loadPublicCollections(),
   A.setPersistence(auth,A.browserSessionPersistence)
  ]);
  if(snap?.exists())live=valid(body(snap));
  ready=true;
  A.onAuthStateChanged(auth,async u=>{
   userOK=false;authRole=null;authRecord=null;authUser=null;
   try{
    if(u){
     const res=await resolveRole(u);
     if(res.role){
      authRole=res.role;authRecord=res.record;authUser=u;
      userOK=res.role==='owner';
     }else{
      await A.signOut(auth);
      notify('Sorry, not authorised. Sign in with '+OWNER+' or an active Managing Editor Gmail account.');
     }
    }
   }catch(e){notify('Please sign in again.')}
   if(!userOK){if(preview&&!isStudio())location.hash='#/studio';draft=null;active=false;historyList=[];editing=null;touched=dirty=false;preview=false;if($('#pop').open)$('#pop').close()}
   if(authRole!=='owner'&&authRole!=='managing_editor'&&typeof pubState!=='undefined'){pubState.loaded=false;pubState.mailData=null;pubState.current=null}
   const rt=route()[0];
   if(isStudio()||rt==='identity'||(rt==='seeds'&&route()[1]==='publisher'))render()
  })
 }
 async function refreshRole(){
  if(demo||!auth?.currentUser)return null;
  const res=await resolveRole(auth.currentUser);
  authRole=res.role;authRecord=res.record;userOK=res.role==='owner';
  if(!res.role){await logout();notify('Your SEEDS administrative access has been revoked or suspended.');if(typeof render==='function')render()}
  return res.role;
 }
 async function login(){
  if(demo||!ready)throw Error('Sorry, not authorised. Connect Firebase and reload.');
  const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account',login_hint:OWNER});
  await A.signInWithPopup(auth,provider)
 }
 async function loginSeeds(){
  if(demo||!ready)throw Error('Sorry, not authorised. Connect Firebase and reload.');
  const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  await A.signInWithPopup(auth,provider)
 }
 async function logout(){userOK=false;authRole=null;authRecord=null;draft=null;active=false;authUser=null;historyList=[];if(typeof pubState!=='undefined'){pubState.loaded=false;pubState.mailData=null;pubState.current=null}if(!demo&&auth)await A.signOut(auth)}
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
 return {
  init,watchPublished,login,loginSeeds,logout,open,write,restore,refreshRole,
  allowed:()=>!demo&&userOK,
  isOwner:()=>!demo&&authRole==='owner',
  isSeedsAdmin:()=>!demo&&(authRole==='owner'||authRole==='managing_editor'),
  role:()=>authRole,
  email:()=>normEmail(authUser?.email),
  displayName:()=>authRecord?.name||authUser?.displayName||normEmail(authUser?.email)||OWNER,
  record:()=>authRecord,
  ctx:()=>({db,auth,F,A,handleFirestoreError,loadPublicCollections})
 }
})();

const SEEDS_DB=(()=>{
 function env(){const c=DB.ctx();if(!c.db)throw Error('Database not ready.');return c}
 function randToken(len=24){
  const b=new Uint8Array(len);crypto.getRandomValues(b);
  return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
 }
 function requireSeedsAdmin(){
  if(!DB.isSeedsAdmin())throw Error('Sorry, not authorised. Active owner or Managing Editor account required.');
 }
 function isPermErr(e){return /permission[-_ ]?denied|insufficient permissions/i.test(String(e?.message||e?.code||''))}
 async function logActivity(action,target='',details=''){
  if(!DB.isSeedsAdmin()||demo)return;
  try{
   const {db,F}=env();
   const id=('log-'+Date.now().toString(36)+'-'+randToken(4)).slice(0,120);
   await F.setDoc(F.doc(db,'seeds_audit_log',id),{
    id,
    actorEmail:DB.email(),
    actorName:String(DB.displayName()||'').slice(0,140),
    actorRole:DB.role()==='owner'?'owner':'managing_editor',
    action:String(action||'action').slice(0,80),
    target:String(target||'').slice(0,200),
    details:String(details||'').slice(0,1000),
    at:F.serverTimestamp()
   });
  }catch{}
 }
 async function loadAllAdmin(){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  const isOwn=DB.isOwner();
  let drafts=[],issues=[],subs=[],invites=[],revs=[],analytics={},groups=[],profiles=[],privates={},contributors=[],contributorPrivates={},managingEditors=[],auditLog=[],editorsInitialized=true,cfg=clone(seedsConfig);
  try{
   const baseQueries=[
    F.getDocs(F.query(F.collection(db,'seeds_drafts'),F.limit(100))),
    F.getDocs(F.query(F.collection(db,'seeds_issues'),F.limit(150))),
    F.getDocs(F.query(F.collection(db,'seeds_submissions'),F.limit(100))),
    F.getDocs(F.query(F.collection(db,'seeds_invites'),F.limit(60))),
    F.getDocs(F.query(F.collection(db,'seeds_revisions'),F.limit(40))),
    F.getDocs(F.query(F.collection(db,'seeds_analytics'),F.limit(150))),
    F.getDocFromServer(F.doc(db,'seeds_config','settings')),
    F.getDocs(F.query(F.collection(db,'seeds_contributors'),F.limit(150))),
    F.getDocs(F.query(F.collection(db,'seeds_contributors_private'),F.limit(150))),
    F.getDocs(F.query(F.collection(db,'seeds_admins'),F.limit(100))),
    F.getDocs(F.query(F.collection(db,'seeds_audit_log'),F.orderBy('at','desc'),F.limit(120)))
   ];
   const ownerQueries=isOwn?[
    F.getDocs(F.query(F.collection(db,'people_groups'),F.limit(50))),
    F.getDocs(F.collection(db,'people_profiles')),
    F.getDocs(F.query(F.collection(db,'people_private'),F.limit(150))),
    F.getDocFromServer(F.doc(db,'seeds_config','editors_initialized')).catch(()=>null)
   ]:[];
   const results=await Promise.all([...baseQueries,...ownerQueries]);
   const [dSnap,iSnap,sSnap,invSnap,rSnap,aSnap,cSnap,scSnap,scvSnap,admSnap,logSnap]=results;
   drafts=dSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||''));
   issues=iSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.issueNumber||0)-(a.issueNumber||0));
   subs=sSnap.docs.map(d=>({id:d.id,status:d.data().status,inviteToken:d.data().inviteToken||'',...JSON.parse(d.data().body)})).sort((a,b)=>(b.submittedAt||'').localeCompare(a.submittedAt||''));
   invites=invSnap.docs.map(d=>d.data()).sort((a,b)=>String(b.expiresAt||'').localeCompare(String(a.expiresAt||'')));
   revs=rSnap.docs.map(d=>({id:d.id,...JSON.parse(d.data().body)})).sort((a,b)=>(b.savedAt||'').localeCompare(a.savedAt||''));
   for(const a of aSnap.docs)analytics[a.id]=a.data().views||0;
   if(cSnap.exists()){cfg={...clone(SEEDS_DEFAULTS.CONFIG),...JSON.parse(cSnap.data().body)};seedsConfig=cfg;seedsConfigRev=cSnap.data().revision||0}
   contributors=scSnap.docs.map(d=>JSON.parse(d.data().body)).sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
   for(const cv of scvSnap.docs)contributorPrivates[cv.id]=JSON.parse(cv.data().body);
   managingEditors=admSnap.docs.map(d=>{
    const x=d.data();
    return {
     ...x,
     email:String(x.email||d.id).toLowerCase(),
     createdAtIso:x.createdAt?.toDate?x.createdAt.toDate().toISOString():'',
     atIso:x.at?.toDate?x.at.toDate().toISOString():''
    };
   }).sort((a,b)=>String(a.name||a.email).localeCompare(String(b.name||b.email)));
   auditLog=logSnap.docs.map(d=>{
    const x=d.data();
    return {...x,atIso:x.at?.toDate?x.at.toDate().toISOString():''};
   });
   if(isOwn){
    const [gSnap,pSnap,pvSnap,initSnap]=results.slice(baseQueries.length);
    const gMap=new Map(SEEDS_DEFAULTS.DEFAULT_GROUPS.map(g=>[g.id,clone(g)]));
    for(const g of gSnap.docs)if(g.id!=='board')gMap.set(g.id,JSON.parse(g.data().body));
    groups=[...gMap.values()].sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
    profiles=pSnap.docs.map(d=>councilProfile(JSON.parse(d.data().body))).sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
    for(const pv of pvSnap.docs)privates[pv.id]=JSON.parse(pv.data().body);
    editorsInitialized=Boolean(initSnap?.exists&&initSnap.exists());
    peopleGroups=groups;
   }
  }catch(e){
   if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();
   handleFirestoreError(e,OperationType.LIST,'seeds_publisher')
  }
  return {drafts,issues,subs,invites,revs,analytics,groups,profiles,privates,contributors,contributorPrivates,managingEditors,auditLog,editorsInitialized,config:cfg}
 }
 async function saveDraft(item){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  const id=item.id;
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid draft ID.');
  const now=new Date().toISOString();
  const rec={...clone(item),updatedAt:now};
  const payload={id,status:rec.workflowStage||'draft',issueNumber:Number(rec.issueNumber||0),body:JSON.stringify(rec),at:F.serverTimestamp()};
  try{
   await F.setDoc(F.doc(db,'seeds_drafts',id),payload);
   await logActivity('draft_save',rec.title||id,`Stage: ${rec.workflowStage||'draft'} · Issue #${rec.issueNumber||0}`);
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.WRITE,'seeds_drafts/'+id)}
  return rec
 }
 async function saveRevision(item,label='Snapshot'){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  const rid=(slug(item.id||'rev')+'-'+Date.now()).slice(0,120);
  const body=JSON.stringify({...clone(item),revLabel:label,savedAt:new Date().toISOString(),sourceId:item.id});
  try{
   await F.setDoc(F.doc(db,'seeds_revisions',rid),{id:rid,status:item.status||item.workflowStage||'draft',issueNumber:Number(item.issueNumber||0),body,at:F.serverTimestamp()});
  }catch(e){handleFirestoreError(e,OperationType.CREATE,'seeds_revisions/'+rid)}
 }
 async function deleteDraft(id){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  try{
   await F.deleteDoc(F.doc(db,'seeds_drafts',id));
   await logActivity('draft_delete',id,'Deleted working draft.');
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.DELETE,'seeds_drafts/'+id)}
 }
 async function publishIssue(item,status='published'){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  const id=item.id;
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid issue slug/ID.');
  const now=new Date().toISOString();
  const rec={...clone(item),status,updatedAt:now,publishedAt:status==='scheduled'?'':item.publishedAt||now};
  if(rec.article?.html)rec.article.blocks=readLetter(rec.article.html).blocks;
  const body=JSON.stringify(rec);
  if(new TextEncoder().encode(body).length>740000)throw Error('Issue exceeds 740 KB limit. Compress images or use HTTPS links.');
  try{
   await F.setDoc(F.doc(db,'seeds_issues',id),{id,status,issueNumber:Number(rec.issueNumber||0),body,at:F.serverTimestamp()});
   await saveRevision(rec,status==='published'?'Published':status==='archived'?'Archived':'Scheduled');
   await logActivity('edition_'+status,rec.title||id,`Issue #${rec.issueNumber||0} (${id})`);
   await loadPublicCollections();
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();if(!e?.message?.startsWith('Issue exceeds'))handleFirestoreError(e,OperationType.WRITE,'seeds_issues/'+id);else throw e}
  return rec
 }
 async function deleteIssue(id){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  try{
   await F.deleteDoc(F.doc(db,'seeds_issues',id));
   await logActivity('edition_delete',id,'Permanently deleted SEEDS edition.');
   await loadPublicCollections()
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.DELETE,'seeds_issues/'+id)}
 }
 async function saveConfig(cfg){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  const next=(seedsConfigRev||0)+1;
  const body=JSON.stringify(cfg);
  try{
   await F.setDoc(F.doc(db,'seeds_config','settings'),{revision:next,body,at:F.serverTimestamp()});
   seedsConfig=clone(cfg);seedsConfigRev=next;
   await logActivity('settings_update','seeds_config/settings',`Masthead: ${cfg.masthead||'Varsity'} · Next issue #${cfg.nextIssueNumber||1}`);
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.WRITE,'seeds_config/settings')}
 }
 async function createInvite(label,expiresAt,promptNote=''){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  const token=randToken(16);
  const row={token,label:String(label||'Contributor').slice(0,200),status:'active',expiresAt:String(expiresAt||'').slice(0,40),promptNote:String(promptNote||'').slice(0,2000),at:F.serverTimestamp()};
  try{
   await F.setDoc(F.doc(db,'seeds_invites',token),row);
   await logActivity('invite_create',String(label||'Contributor'),expiresAt?'Expires '+expiresAt:'No expiry');
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.CREATE,'seeds_invites/'+token)}
  return token
 }
 async function setInviteStatus(inv,status){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  const row={token:inv.token,label:inv.label||'',status,expiresAt:inv.expiresAt||'',promptNote:inv.promptNote||'',at:F.serverTimestamp()};
  try{
   await F.setDoc(F.doc(db,'seeds_invites',inv.token),row);
   await logActivity('invite_'+status,inv.label||inv.token,'Updated invite status to '+status);
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.UPDATE,'seeds_invites/'+inv.token)}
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
  requireSeedsAdmin();
  const {db,F,handleFirestoreError}=env();
  const clean={...clone(sub),status};
  delete clean.id;delete clean.inviteToken;
  try{
   await F.setDoc(F.doc(db,'seeds_submissions',sub.id),{id:sub.id,status,inviteToken:sub.inviteToken||'',issueNumber:0,body:JSON.stringify(clean),at:F.serverTimestamp()});
   await logActivity('submission_'+status,sub.title||sub.id,'Author: '+(sub.author||'Unknown'));
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.UPDATE,'seeds_submissions/'+sub.id)}
 }
 async function saveContributor(pub,priv){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  const id=pub.id;
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid contributor profile ID.');
  const cleanPub={...clone(pub)};
  cleanPub.publicEmail=priv.showEmail&&priv.email?priv.email:'';
  cleanPub.publicPhone=priv.showPhone&&priv.phone?priv.phone:'';
  const publicFlag=Boolean(cleanPub.isPublic&&cleanPub.active);
  try{
   await Promise.all([
    F.setDoc(F.doc(db,'seeds_contributors',id),{id,isPublic:publicFlag,active:Boolean(cleanPub.active),body:JSON.stringify(cleanPub),at:F.serverTimestamp()}),
    F.setDoc(F.doc(db,'seeds_contributors_private',id),{id,body:JSON.stringify({...clone(priv),id}),at:F.serverTimestamp()})
   ]);
   await logActivity('contributor_save',cleanPub.name||id,`Groups: ${(cleanPub.groups||[]).join(', ')||'editorial'}`);
   await loadPublicCollections();
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.WRITE,'seeds_contributors/'+id)}
 }
 async function deleteContributor(id){
  requireSeedsAdmin();
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  try{
   await Promise.all([F.deleteDoc(F.doc(db,'seeds_contributors',id)),F.deleteDoc(F.doc(db,'seeds_contributors_private',id))]);
   await logActivity('contributor_delete',id,'Removed SEEDS contributor/editorial profile.');
   await loadPublicCollections();
  }catch(e){if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();handleFirestoreError(e,OperationType.DELETE,'seeds_contributors/'+id)}
 }
 async function savePerson(pub,priv){
  if(!DB.allowed())throw Error('Only the permanent owner can manage Rebirth Worship leadership profiles.');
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
   await logActivity('profile_save',cleanPub.name||id,`Groups: ${(cleanPub.groups||[]).join(', ')||'none'}`);
   await loadPublicCollections();
  }catch(e){handleFirestoreError(e,OperationType.WRITE,'people_profiles/'+id)}
 }
 async function deletePerson(id){
  if(!DB.allowed())throw Error('Only the permanent owner can delete Rebirth Worship leadership profiles.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  try{
   await Promise.all([F.deleteDoc(F.doc(db,'people_profiles',id)),F.deleteDoc(F.doc(db,'people_private',id))]);
   await logActivity('profile_delete',id,'Removed leadership profile.');
   await loadPublicCollections();
  }catch(e){handleFirestoreError(e,OperationType.DELETE,'people_profiles/'+id)}
 }
 async function saveGroup(g){
  if(!DB.allowed())throw Error('Only the permanent owner can manage leadership group definitions.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(g.id))throw Error('Invalid group ID.');
  try{
   await F.setDoc(F.doc(db,'people_groups',g.id),{id:g.id,isPublic:Boolean(g.isPublic),active:true,body:JSON.stringify(g),at:F.serverTimestamp()});
   await loadPublicCollections();
  }catch(e){handleFirestoreError(e,OperationType.WRITE,'people_groups/'+g.id)}
 }
 async function deleteGroup(id){
  if(!DB.allowed())throw Error('Only the permanent owner can delete leadership group definitions.');
  const {db,F,handleFirestoreError,loadPublicCollections}=env();
  try{await F.deleteDoc(F.doc(db,'people_groups',id));await loadPublicCollections()}catch(e){handleFirestoreError(e,OperationType.DELETE,'people_groups/'+id)}
 }
 async function saveManagingEditor({email,name,photo='',bio='',status='active',profileId='',isNew=true}){
  requireSeedsAdmin();
  const em=String(email||'').trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,63}$/.test(em))throw Error('Enter a valid Gmail / Google account address.');
  if(em===OWNER)throw Error(OWNER+' is the permanent owner and cannot be modified or demoted.');
  const cleanName=String(name||'').trim().slice(0,140);
  if(!cleanName)throw Error('Enter the Managing Editor’s full name.');
  const cleanPhoto=safeImage(photo)||'';
  if(cleanPhoto.length>160000)throw Error('Photograph is too large. Crop a smaller portrait or use an HTTPS URL.');
  const cleanBio=String(bio||'').trim().slice(0,2500);
  const {db,F,handleFirestoreError}=env();
  const ref=F.doc(db,'seeds_admins',em);
  try{
   const existing=await F.getDocFromServer(ref);
   if(existing.exists()){
    const prev=existing.data();
    const nextStatus=['active','suspended','revoked'].includes(status)?status:(prev.status||'active');
    if(!DB.isOwner()&&prev.status!=='active'&&nextStatus!==prev.status){
     throw Error('Only the permanent owner ('+OWNER+') can reinstate or change the status of a suspended or revoked Managing Editor.');
    }
    const row={
     name:cleanName,
     status:nextStatus,
     photo:cleanPhoto,
     bio:cleanBio,
     profileId:String(profileId||prev.profileId||'').slice(0,128),
     updatedBy:DB.email(),
     at:F.serverTimestamp()
    };
    await F.updateDoc(ref,row);
    const act=prev.status!==nextStatus?'managing_editor_'+nextStatus:'managing_editor_update';
    await logActivity(act,em,`Name: ${cleanName} · Status: ${nextStatus}`);
   }else{
    if(!DB.isOwner()&&status!=='active'){
     throw Error('Only the permanent owner ('+OWNER+') can create a non-active Managing Editor record.');
    }
    const nextStatus=['active','suspended','revoked'].includes(status)?status:'active';
    const row={
     email:em,
     name:cleanName,
     role:'managing_editor',
     status:nextStatus,
     photo:cleanPhoto,
     bio:cleanBio,
     profileId:String(profileId||'').slice(0,128),
     addedBy:DB.email(),
     updatedBy:DB.email(),
     createdAt:F.serverTimestamp(),
     at:F.serverTimestamp()
    };
    await F.setDoc(ref,row);
    await logActivity(nextStatus==='active'?'managing_editor_add':'managing_editor_'+nextStatus,em,`${nextStatus==='active'?'Added':'Set status to '+nextStatus+' for'} ${cleanName}.`);
   }
  }catch(e){
   if(String(e?.message||'').startsWith('Only the permanent owner'))throw e;
   if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();
   handleFirestoreError(e,OperationType.WRITE,'seeds_admins/'+em)
  }
 }
 async function removeManagingEditor(email){
  requireSeedsAdmin();
  const em=String(email||'').trim().toLowerCase();
  if(em===OWNER)throw Error(OWNER+' is the permanent owner and cannot be removed.');
  const {db,F,handleFirestoreError}=env();
  try{
   const ref=F.doc(db,'seeds_admins',em);
   const snap=await F.getDocFromServer(ref);
   if(snap.exists()){
    await F.updateDoc(ref,{status:'revoked',updatedBy:DB.email(),at:F.serverTimestamp()});
   }else{
    throw Error('Managing Editor record not found.');
   }
   await logActivity('managing_editor_revoked',em,'Revoked Managing Editor access. Only the permanent owner can reinstate this account.');
  }catch(e){
   if(String(e?.message||'')==='Managing Editor record not found.')throw e;
   if(isPermErr(e)&&!DB.isOwner())await DB.refreshRole();
   handleFirestoreError(e,OperationType.UPDATE,'seeds_admins/'+em)
  }
 }
 async function initializeDefaultEditors(){
  if(!DB.allowed())throw Error('Only the permanent owner ('+OWNER+') can run the one-time Managing Editor initialization.');
  const {db,F,handleFirestoreError}=env();
  const seedEmails=['ifynicoleasimole@gmail.com','egheomachristabel@gmail.com'];
  const sentinelRef=F.doc(db,'seeds_config','editors_initialized');
  const created=[],skipped=[];
  try{
   const sent=await F.getDocFromServer(sentinelRef);
   if(sent.exists())throw Error('One-time initialization has already been completed and cannot be re-run.');
   for(const em of seedEmails){
    const ref=F.doc(db,'seeds_admins',em);
    const snap=await F.getDocFromServer(ref);
    if(snap.exists()){skipped.push(em);continue}
    await F.setDoc(ref,{
     email:em,
     name:em,
     role:'managing_editor',
     status:'active',
     photo:'',
     bio:'',
     profileId:'',
     addedBy:DB.email(),
     updatedBy:DB.email(),
     createdAt:F.serverTimestamp(),
     at:F.serverTimestamp()
    });
    created.push(em);
   }
   await F.setDoc(sentinelRef,{
    revision:1,
    body:JSON.stringify({initializedBy:DB.email(),initializedAt:new Date().toISOString(),created,skipped}),
    at:F.serverTimestamp()
   });
   await logActivity('editors_initialized','seeds_admins',`Created: ${created.join(', ')||'none'} · Already existed: ${skipped.join(', ')||'none'}`);
   return {created,skipped};
  }catch(e){
   if(/already been completed|Only the permanent owner/.test(String(e?.message||'')))throw e;
   handleFirestoreError(e,OperationType.WRITE,'seeds_config/editors_initialized')
  }
 }
 async function restoreBackup(backup){
  requireSeedsAdmin();
  if(!backup||typeof backup!=='object')throw Error('Select a valid SEEDS JSON backup file.');
  const restored={drafts:0,issues:0,config:false};
  if(backup.config&&typeof backup.config==='object'){
   await saveConfig({...clone(SEEDS_DEFAULTS.CONFIG),...backup.config});
   restored.config=true;
  }
  if(Array.isArray(backup.drafts)){
   for(const d of backup.drafts){
    if(d&&d.id&&/^[a-zA-Z0-9_-]{1,128}$/.test(d.id)){await saveDraft(d);restored.drafts++}
   }
  }
  if(Array.isArray(backup.issues)){
   for(const i of backup.issues){
    if(i&&i.id&&/^[a-zA-Z0-9_-]{1,128}$/.test(i.id)){
     await publishIssue(i,['published','scheduled','archived'].includes(i.status)?i.status:'archived');
     restored.issues++
    }
   }
  }
  await logActivity('backup_restore','SEEDS Backup',`Restored ${restored.issues} edition(s), ${restored.drafts} draft(s), config: ${restored.config?'yes':'no'}.`);
  return restored;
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
 return {
  loadAllAdmin,saveDraft,saveRevision,deleteDraft,publishIssue,deleteIssue,saveConfig,
  createInvite,setInviteStatus,getInvite,submitContribution,updateSubmissionStatus,
  saveContributor,deleteContributor,savePerson,deletePerson,saveGroup,deleteGroup,
  saveManagingEditor,removeManagingEditor,initializeDefaultEditors,restoreBackup,logActivity,recordView
 }
})();

const MailAdmin=(()=>{
 async function call(op,payload={}){
  if(!MAIL)throw Error('Mailing service is not connected in public/config.js.');
  if(!DB.isSeedsAdmin()||!authUser)throw Error('Sign in with '+OWNER+' or an active Managing Editor Gmail account.');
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
