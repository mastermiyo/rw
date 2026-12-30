// SEEDS Publisher (/seeds/publisher) & Contributor Writing Portal (/seeds/submit)
let pubState={
 loaded:false,loading:false,view:'dashboard',
 drafts:[],issues:[],subs:[],invites:[],revs:[],analytics:{},
 groups:[],profiles:[],privates:{},contributors:[],contributorPrivates:{},managingEditors:[],auditLog:[],editorsInitialized:true,config:null,
 editingEditor:null,editingContributorId:null,auditFilter:'',
 current:null,undoStack:[],redoStack:[],autoSaveTimer:null,lastSavedAt:'',
 mailData:null,mailLoading:false,mailError:'',
 subSearch:'',subFilter:'all',subFrom:'',subTo:'',
 emailPreviewMode:'desktop',selectedCampaignIssue:'',selectedSubReview:null,
 portalToken:'',portalInvite:null,portalChecked:false,portalSubmitted:false,
 portalDraft:null,portalUndo:[],portalRedo:[],portalUndoBound:false
};

function isPublisher(){const r=route();return r[0]==='seeds'&&r[1]==='publisher'}
function isSubmitPortal(){const r=route();return r[0]==='seeds'&&r[1]==='submit'}

function blankEdition(cfg){
 const c=cfg||seedsConfig||SEEDS_DEFAULTS.CONFIG;
 const edId=c.defaultEditorId||'';
 const edProf=pubState.contributors.find(p=>p.id===edId)||pubState.profiles.find(p=>p.id===edId)||seedsContributors.find(p=>p.id===edId)||peopleProfiles.find(p=>p.id===edId)||null;
 const edPriv=edId?(pubState.contributorPrivates[edId]||pubState.privates[edId]||{}):{};
 return {
  id:'',
  issueNumber:Number(c.nextIssueNumber||1),
  date:today(),
  title:'',
  subtitle:'',
  summary:'',
  reference:'',
  tone:'Orange',
  masthead:c.masthead||'Varsity',
  cover:'',
  seoTitle:'',
  seoDescription:'',
  seoImageMode:'auto',
  seoImage:'',
  workflowStage:'draft',
  status:'draft',
  scheduledDate:'',
  send:'',
  reviewNotes:'',
  editorTable:{
   enabled:true,
   profileId:edProf?.id||'',
   name:edProf?.name||'',
   designation:(edProf?.groupRoles?.editorial||edProf?.designation||edProf?.role||'Editor'),
   photo:edProf?.photo||'',
   editorialTitle:'',
   messageHtml:'<p></p>',
   signature:edProf?.name||'',
   email:edPriv.showEmail?edPriv.email:(edProf?.publicEmail||''),
   phone:edPriv.showPhone?edPriv.phone:(edProf?.publicPhone||''),
   date:today()
  },
  contributor:{
   profileId:'',
   name:'',
   photo:'',
   bio:'',
   contact:'',
   socialLinks:[]
  },
  article:{
   html:'<p></p>',
   blocks:[],
   referencesHtml:'',
   supportingImages:[]
  },
  onRepeat:{
   enabled:false,
   songTitle:'',
   artist:'',
   cover:'',
   spotify:'',
   apple:'',
   youtube:'',
   other:'',
   commentary:''
  },
  verseCarrying:{
   enabled:false,
   reference:'',
   translation:'',
   text:'',
   commentary:''
  },
  customSections:(c.customSections||[]).map(cs=>({id:cs.id,title:cs.title,enabled:false,html:''})),
  editorialCredits:[],
  sectionOrder:[...(c.sectionOrder||SEEDS_DEFAULTS.SECTION_ORDER)],
  hiddenSections:[...(c.hiddenSections||[])]
 };
}

function hydrateEdition(raw){
 const base=blankEdition(pubState.config);
 const src=clone(raw||{});
 const merged={
  ...base,...src,
  editorTable:{...base.editorTable,...(src.editorTable||{})},
  contributor:{...base.contributor,...(src.contributor||{}),name:src.contributor?.name||src.author||''},
  article:{...base.article,...(src.article||{}),html:src.article?.html||src.html||'<p></p>'},
  onRepeat:{...base.onRepeat,...(src.onRepeat||{})},
  verseCarrying:{...base.verseCarrying,...(src.verseCarrying||{})},
  editorialCredits:Array.isArray(src.editorialCredits)?src.editorialCredits:[],
  sectionOrder:Array.isArray(src.sectionOrder)&&src.sectionOrder.length?src.sectionOrder:base.sectionOrder,
  hiddenSections:Array.isArray(src.hiddenSections)?src.hiddenSections:base.hiddenSections
 };
 if(!Array.isArray(merged.customSections)||!merged.customSections.length)merged.customSections=base.customSections;
 return merged;
}

async function loadPublisherData(force=false){
 if((pubState.loaded&&!force)||pubState.loading||!DB.isSeedsAdmin())return;
 pubState.loading=true;
 try{
  const res=await SEEDS_DB.loadAllAdmin();
  pubState.drafts=res.drafts;
  pubState.issues=res.issues;
  pubState.subs=res.subs;
  pubState.invites=res.invites;
  pubState.revs=res.revs;
  pubState.analytics=res.analytics;
  pubState.groups=res.groups;
  pubState.profiles=res.profiles;
  pubState.privates=res.privates;
  pubState.contributors=res.contributors||[];
  pubState.contributorPrivates=res.contributorPrivates||{};
  pubState.managingEditors=res.managingEditors||[];
  pubState.auditLog=res.auditLog||[];
  pubState.editorsInitialized=res.editorsInitialized!==false;
  pubState.config=res.config;
  const maxNum=Math.max(0,...res.issues.map(i=>Number(i.issueNumber||0)),...res.drafts.map(d=>Number(d.issueNumber||0)));
  if(pubState.config&&Number(pubState.config.nextIssueNumber||1)<=maxNum)pubState.config.nextIssueNumber=maxNum+1;
  if(!pubState.current)pubState.current=blankEdition(pubState.config);
  pubState.loaded=true;
 }catch(e){notify(errorMsg(e))}finally{pubState.loading=false;if(isPublisher())render()}
}

async function loadMailAdminData(){
 if(!MAIL||!DB.isSeedsAdmin()||pubState.mailLoading)return;
 pubState.mailLoading=true;pubState.mailError='';
 try{
  pubState.mailData=await MailAdmin.call('summary');
 }catch(e){pubState.mailError=errorMsg(e)}finally{pubState.mailLoading=false;if(isPublisher())render()}
}

async function signInSeeds(){
 try{await DB.loginSeeds();render()}catch(e){report(e)}
}

function publisherPage(){
 if(demo||(!ready&&problem)){
  return `<section class="pad Milk people"><div class="mono">SEEDS Publisher / Restricted</div><h1>Sorry, not authorised.</h1><p class="lead">SEEDS Publisher is only available when connected and signed in with the Rebirth Worship owner account or an authorized Managing Editor Google account.</p>${problem?'<p>'+esc(problem)+'</p>':''}</section>`;
 }
 if(!DB.isSeedsAdmin()){
  return `<section class="pad Plum pubAuth"><div class="mono">SEEDS Publisher / Editorial Workspace</div>${mast()}<h1>Restricted editorial access.</h1><p class="lead">Sign in with an authorized Google account to access SEEDS Publisher.</p><div class="actions"><button class="pill" onclick="signInSeeds()" ${ready?'':'disabled'}>Sign in with Google</button><a class="pill outline" href="#/seeds">Back to SEEDS</a></div><p class="feedback" role="alert"></p></section>`;
 }
 if(!pubState.loaded){
  loadPublisherData();
  return `<section class="pad Plum pubAuth"><div class="mono">SEEDS Publisher</div><p id="loading">Opening SEEDS Publisher…</p></section>`;
 }
 const roleLabel=DB.isOwner()?'Permanent Owner':'Managing Editor';
 const navItems=[
  ['dashboard','Dashboard'],
  ['create','Create post'],
  ['drafts',`Drafts (${pubState.drafts.length})`],
  ['submissions',`Contributor submissions (${pubState.subs.filter(s=>s.status==='pending').length})`],
  ['review',`Editorial review (${pubState.drafts.filter(d=>d.workflowStage==='editorial_review').length})`],
  ['scheduled',`Scheduled publications (${pubState.issues.filter(i=>i.status==='scheduled').length})`],
  ['published',`Published posts (${pubState.issues.filter(i=>i.status==='published').length})`],
  ['contributors','Contributors'],
  ['editorial','Editorial team'],
  ['subscribers','Subscriptions'],
  ['campaigns','Email campaigns'],
  ['analytics','Analytics'],
  ['activity','Activity log'],
  ['settings','Publication settings']
 ];
 return `<div class="pubShell">
  <aside class="pubSide Plum" aria-label="SEEDS Publisher Navigation">
   <div class="pubBrand"><a href="#/seeds">${mast()}</a><div class="mono">Editorial Workspace</div><div class="pubRoleBadge">${esc(roleLabel)}<br><small>${esc(DB.email()||OWNER)}</small></div></div>
   <nav class="pubNav">${navItems.map(([id,label])=>`<button type="button" aria-current="${pubState.view===id?'page':'false'}" onclick="setPubView('${id}')">${esc(label)}</button>`).join('')}</nav>
   <div class="pubSideFoot">
    ${DB.isOwner()?'<a class="under" href="#/studio">Back to Studio</a>':''}
    <a class="under" href="#/seeds">View SEEDS ↗</a>
    <a class="under" href="#/seeds/submit" target="_blank" rel="noopener">Contributor portal ↗</a>
    <button type="button" class="under" onclick="logOut()">Sign out</button>
   </div>
  </aside>
  <div class="pubMain Milk">
   ${renderPubView()}
  </div>
 </div>`;
}

function setPubView(v){
 pubState.view=v;
 pubState.editingEditor=null;
 pubState.editingContributorId=null;
 if(v==='create'&&!pubState.current)pubState.current=blankEdition(pubState.config);
 if(['dashboard','subscribers','campaigns','analytics','activity'].includes(v)&&MAIL&&!pubState.mailData&&!pubState.mailLoading)loadMailAdminData();
 render();
 if(v==='create')setTimeout(syncPubEditorDom,0);
}

function renderPubView(){
 switch(pubState.view){
  case 'dashboard':return pubDashboard();
  case 'create':return pubCreateView();
  case 'drafts':return pubDraftsView();
  case 'submissions':return pubSubmissionsView();
  case 'review':return pubReviewView();
  case 'scheduled':return pubScheduledView();
  case 'published':return pubPublishedView();
  case 'contributors':return pubContributorsView();
  case 'editorial':return pubEditorialTeamView();
  case 'subscribers':return pubSubscribersView();
  case 'campaigns':return pubCampaignsView();
  case 'analytics':return pubAnalyticsView();
  case 'activity':return pubActivityLogView();
  case 'settings':return pubSettingsView();
  default:return pubDashboard();
 }
}

function pubDashboard(){
 const published=pubState.issues.filter(i=>i.status==='published');
 const scheduled=pubState.issues.filter(i=>i.status==='scheduled');
 const pendingSubs=pubState.subs.filter(s=>s.status==='pending');
 const dueScheduled=scheduled.filter(i=>i.scheduledDate&&i.scheduledDate<=today());
 const md=pubState.mailData;
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Dashboard.</h1></div><div class="actions"><button class="pill" onclick="startNewPublication()">Create post</button><button class="pill outline" onclick="loadPublisherData(true);if(MAIL)loadMailAdminData()">Refresh</button></div></div>
  ${dueScheduled.length?`<div class="importBox"><strong>Scheduled publication${dueScheduled.length===1?' is':'s are'} due today or earlier:</strong> ${dueScheduled.map(i=>`<button class="under" onclick="promoteScheduledIssue('${esc(i.id)}')">Publish Issue #${i.issueNumber}: ${esc(i.title)}</button>`).join(' · ')} <span class="mono">(Spark free plan has no server cron; publish scheduled web editions with one click.)</span></div>`:''}
  <div class="statGrid">
   <div class="statCard"><span class="mono">Published posts</span><strong>${published.length}</strong></div>
   <div class="statCard"><span class="mono">Working drafts</span><strong>${pubState.drafts.length}</strong></div>
   <div class="statCard"><span class="mono">Pending submissions</span><strong>${pendingSubs.length}</strong></div>
   <div class="statCard"><span class="mono">Scheduled web editions</span><strong>${scheduled.length}</strong></div>
   <div class="statCard"><span class="mono">Active subscribers</span><strong>${MAIL?(md?md.counts?.active??'—':'…'):'Not linked'}</strong></div>
   <div class="statCard"><span class="mono">Pending confirmations</span><strong>${MAIL?(md?md.counts?.pending??'—':'…'):'Not linked'}</strong></div>
  </div>
  <div class="split pubDashCols">
   <div>
    <h3>Recent editions &amp; drafts</h3>
    ${[...pubState.drafts.slice(0,4).map(d=>`<div class="entry"><div><strong>${esc(d.title||'Untitled draft')}</strong><small>Draft · Issue #${d.issueNumber||'?'} · ${esc(d.workflowStage||'draft')}</small></div><button class="under" onclick="openDraftInEditor('${esc(d.id)}')">Edit</button></div>`),...published.slice(0,4).map(i=>`<div class="entry"><div><strong>${esc(i.title)}</strong><small>Published Issue #${i.issueNumber} · ${month(i.date)}</small></div><a class="under" href="#/seeds/${esc(i.id)}">Read ↗</a></div>`)].join('')||'<p>No publications yet. Start a new edition or review contributor submissions.</p>'}
   </div>
   <div>
    <h3>Mailing infrastructure</h3>
    ${MAIL?(md?`<p>Connected to Google Apps Script &amp; Google Sheet. Daily recipient allowance remaining: <strong>${esc(md.quotaRemaining??'Unknown')}</strong>. Scheduled email campaigns trigger daily at 9:00 AM Regina time when <code>DELIVERY</code> is <code>ON</code>.</p><div class="actions"><button class="pill outline" onclick="setPubView('subscribers')">Manage subscribers</button><button class="pill outline" onclick="setPubView('campaigns')">Email campaigns</button></div>`:`<p>${pubState.mailLoading?'Loading mailing metrics…':esc(pubState.mailError||'Could not reach mailing endpoint.')}</p><button class="under" onclick="loadMailAdminData()">Retry connection</button>`):`<p>Subscriptions &amp; campaigns require setting the Google Apps Script Web App <code>/exec</code> URL in <code>public/config.js</code> (<code>newsletter</code>) and setting Script Property <code>FIREBASE_API_KEY</code> on Apps Script. Read-only web publishing works immediately.</p>`}
   </div>
  </div>`;
}

function startNewPublication(){
 pubState.current=blankEdition(pubState.config);
 pubState.undoStack=[];pubState.redoStack=[];pubState.lastSavedAt='';
 pubState.view='create';
 render();
 setTimeout(syncPubEditorDom,0);
}

function syncPubEditorDom(){
 const ed=$('#pubRichEditor');
 if(ed&&pubState.current){
  ed.innerHTML=pubState.current.article.html||'<p></p>';
  updatePubWordCount();
 }
}

function countWordsFromHtml(html){
 const txt=String(html||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
 return txt?txt.split(' ').length:0;
}

function updatePubWordCount(){
 const ed=$('#pubRichEditor');
 if(!ed||!pubState.current)return;
 const w=countWordsFromHtml(ed.innerHTML);
 const mins=Math.max(1,Math.round(w/205));
 if($('#pubWordMeta'))$('#pubWordMeta').textContent=`${w} words · ~${mins} min read`;
}

function pushUndoSnapshot(){
 if(!pubState.current)return;
 const html=$('#pubRichEditor')?.innerHTML||pubState.current.article.html;
 if(pubState.undoStack[pubState.undoStack.length-1]!==html){
  pubState.undoStack.push(html);
  if(pubState.undoStack.length>50)pubState.undoStack.shift();
  pubState.redoStack=[];
 }
}

function pubRichInput(){
 const ed=$('#pubRichEditor');if(!ed||!pubState.current)return;
 pubState.current.article.html=ed.innerHTML;
 updatePubWordCount();
 schedulePubAutoSave();
}

function schedulePubAutoSave(){
 clearTimeout(pubState.autoSaveTimer);
 pubState.autoSaveTimer=setTimeout(()=>{
  if(!pubState.current)return;
  try{
   readPubFormIntoState();
   localStorage.setItem('rw-pub-autosave',JSON.stringify(pubState.current));
   pubState.lastSavedAt=new Date().toLocaleTimeString();
   if($('#pubAutoStatus'))$('#pubAutoStatus').textContent='Auto-saved locally at '+pubState.lastSavedAt;
  }catch{}
 },1100);
}

function execRichCmd(edId,cmd,val=null){
 const ed=$('#'+edId);if(!ed)return;
 ed.focus();
 if(edId==='pubRichEditor')pushUndoSnapshot();else pushPortalUndo();
 if(cmd==='scripture'){
  const sel=window.getSelection()?.toString()||'Enter Scripture quotation…';
  document.execCommand('insertHTML',false,`<blockquote>${esc(sel)}</blockquote><p></p>`);
 }else if(cmd==='blockquote'){
  document.execCommand('formatBlock',false,'BLOCKQUOTE');
 }else if(cmd==='h2'||cmd==='h3'||cmd==='p'){
  document.execCommand('formatBlock',false,cmd.toUpperCase());
 }else if(cmd==='link'){
  const url=prompt('Enter HTTPS link URL (https://...):','https://');
  if(!url)return;
  const safe=https(url);
  if(!safe){notify('Only valid HTTPS URLs are permitted.');return}
  document.execCommand('createLink',false,safe);
 }else if(cmd==='image'){
  const url=prompt('Enter HTTPS image URL (https://...):','https://');
  if(!url)return;
  const safe=https(url);
  if(!safe){notify('Only valid HTTPS image URLs are permitted.');return}
  const cap=prompt('Optional image caption or alt text:','')||'SEEDS editorial image';
  document.execCommand('insertHTML',false,`<figure><img src="${esc(safe)}" alt="${esc(cap)}"><figcaption>${esc(cap)}</figcaption></figure><p></p>`);
 }else if(cmd==='undo'){
  if(edId==='pubRichEditor'&&pubState.undoStack.length){
   pubState.redoStack.push(ed.innerHTML);
   ed.innerHTML=pubState.undoStack.pop();
   pubState.current.article.html=ed.innerHTML;
  }else if(edId==='portalRichEditor'&&pubState.portalUndo.length){
   pubState.portalRedo.push(ed.innerHTML);
   ed.innerHTML=pubState.portalUndo.pop();
  }else{document.execCommand('undo')}
 }else if(cmd==='redo'){
  if(edId==='pubRichEditor'&&pubState.redoStack.length){
   pubState.undoStack.push(ed.innerHTML);
   ed.innerHTML=pubState.redoStack.pop();
   pubState.current.article.html=ed.innerHTML;
  }else if(edId==='portalRichEditor'&&pubState.portalRedo.length){
   pubState.portalUndo.push(ed.innerHTML);
   ed.innerHTML=pubState.portalRedo.pop();
  }else{document.execCommand('redo')}
 }else{
  document.execCommand(cmd,false,val);
 }
 ed.dispatchEvent(new Event('input'));
}

function richToolbar(edId){
 return `<div class="richBar" role="toolbar" aria-label="Formatting tools">
  <button type="button" onclick="execRichCmd('${edId}','h2')" title="Heading">H2</button>
  <button type="button" onclick="execRichCmd('${edId}','h3')" title="Subheading">H3</button>
  <button type="button" onclick="execRichCmd('${edId}','p')" title="Paragraph">P</button>
  <button type="button" onclick="execRichCmd('${edId}','bold')" title="Bold"><strong>B</strong></button>
  <button type="button" onclick="execRichCmd('${edId}','italic')" title="Italic"><em>I</em></button>
  <button type="button" onclick="execRichCmd('${edId}','blockquote')" title="Quotation">“Quote”</button>
  <button type="button" onclick="execRichCmd('${edId}','scripture')" title="Scripture block">Scripture</button>
  <button type="button" onclick="execRichCmd('${edId}','insertUnorderedList')" title="Bulleted list">• List</button>
  <button type="button" onclick="execRichCmd('${edId}','insertOrderedList')" title="Numbered list">1. List</button>
  <button type="button" onclick="execRichCmd('${edId}','link')" title="Hyperlink">Link</button>
  <button type="button" onclick="execRichCmd('${edId}','image')" title="Supporting image URL">Image</button>
  <button type="button" onclick="execRichCmd('${edId}','undo')" title="Undo">↺ Undo</button>
  <button type="button" onclick="execRichCmd('${edId}','redo')" title="Redo">↻ Redo</button>
 </div>`;
}

function pubCreateView(){
 const ed=pubState.current||blankEdition(pubState.config);
 pubState.current=ed;
 const cfg=pubState.config||SEEDS_DEFAULTS.CONFIG;
 const edProfiles=pubState.contributors.filter(p=>p.active);
 const sectionNames={
  masthead:'SEEDS Masthead',header:'Edition Title & Cover',editorTable:cfg.headings?.editorTable||"From the Editor’s Table",
  article:'Principal Article',onRepeat:cfg.headings?.onRepeat||'On Repeat',verseCarrying:cfg.headings?.verseCarrying||"A Verse I’m Carrying",
  contributor:'About the Contributor',credits:'Editorial Credits',footer:'Previous Editions & Subscription'
 };
 return `<form id="pubForm" class="pubEditorForm" onsubmit="event.preventDefault()">
  <div class="pubHead">
   <div><div class="mono">Issue #${esc(ed.issueNumber)} · ${esc(ed.workflowStage||'draft')}</div><h1>${ed.id&&pubState.issues.some(i=>i.id===ed.id)?'Edit post':'Create post'}.</h1></div>
   <div class="actions">
    <span id="pubAutoStatus" class="mono">${pubState.lastSavedAt?'Auto-saved '+pubState.lastSavedAt:'Draft unsaved'}</span>
    <button type="button" class="under" onclick="previewCurrentEdition()">Publication preview</button>
    <button type="button" class="under" onclick="downloadCurrentEditionHtml()">Download HTML</button>
    <button type="button" class="pill outline" onclick="saveCurrentDraft('draft')">Save draft</button>
    <button type="button" class="pill outline" onclick="saveCurrentDraft('editorial_review')">Send to review</button>
    <button type="button" class="pill" onclick="publishCurrentEdition()">Publish post</button>
   </div>
  </div>

  <div class="pubGridLayout">
   <div class="pubPrincipalCol">
    <section class="pubCard pubArticlePrimary">
     <div class="mono">Principal Article (75–80% editorial weight)</div>
     <p class="pubPromptNote">${esc(cfg.prompts?.article||SEEDS_DEFAULTS.CONFIG.prompts.article).replace(/\n+/g,' ')}</p>
     <div class="fields">
      <label>Edition &amp; Article Title<input name="title" required maxlength="160" value="${esc(ed.title)}" oninput="pubFieldTouch()"></label>
      <label>Subtitle<input name="subtitle" maxlength="200" value="${esc(ed.subtitle)}" oninput="pubFieldTouch()"></label>
      <label>Permanent URL Slug<input name="id" maxlength="90" value="${esc(ed.id)}" placeholder="auto-generated-from-title" ${pubState.issues.some(i=>i.id===ed.id)?'readonly':''}></label>
      <label>Edition Date<input name="date" type="date" required value="${esc(ed.date||today())}" oninput="pubFieldTouch()"></label>
      <label>Issue Number<input name="issueNumber" type="number" min="1" required value="${esc(ed.issueNumber||1)}"></label>
      <label>Primary Scripture Reference (optional)<input name="reference" maxlength="100" value="${esc(ed.reference)}" placeholder="e.g. John 12:24"></label>
      <label>Edition Summary (archive teaser)<textarea name="summary" required maxlength="420">${esc(ed.summary)}</textarea></label>
     </div>
     <div class="richWrap">
      <div class="toolbar"><strong>Main Article</strong><span id="pubWordMeta" class="mono">0 words</span></div>
      ${richToolbar('pubRichEditor')}
      <div id="pubRichEditor" class="richSurface" contenteditable="true" oninput="pubRichInput()">${ed.article.html||'<p></p>'}</div>
     </div>
     <div class="fields">
      <label>References &amp; Footnotes (optional HTML or text)<textarea name="referencesHtml" maxlength="8000">${esc(ed.article.referencesHtml||'')}</textarea></label>
     </div>
    </section>

    <section class="pubCard">
     <div class="toolbar"><h3>From the Editor’s Table</h3><label class="agree"><input type="checkbox" name="edEnabled" ${ed.editorTable.enabled?'checked':''}> Include section</label></div>
     <div class="fields">
      <label>Select Editor Profile (or fill manually below)<select name="edProfileId" onchange="applyEditorProfileToCurrent(this.value)"><option value="">Custom / Manual entry</option>${edProfiles.map(p=>`<option value="${esc(p.id)}" ${ed.editorTable.profileId===p.id?'selected':''}>${esc(p.name)}${p.groupRoles?.editorial?' — '+esc(p.groupRoles.editorial):''}</option>`).join('')}</select></label>
      <label>Editor’s Full Name<input name="edName" maxlength="120" value="${esc(ed.editorTable.name)}"></label>
      <label>Editorial Designation<input name="edDesignation" maxlength="120" value="${esc(ed.editorTable.designation)}"></label>
      <label>Editorial Title<input name="edTitle" maxlength="160" value="${esc(ed.editorTable.editorialTitle)}"></label>
      <label>Editor’s Date<input name="edDate" type="date" value="${esc(ed.editorTable.date||ed.date||today())}"></label>
      <label>Signature (optional)<input name="edSignature" maxlength="120" value="${esc(ed.editorTable.signature)}"></label>
      <label>Optional Email<input name="edEmail" type="email" maxlength="160" value="${esc(ed.editorTable.email)}"></label>
      <label>Optional Telephone<input name="edPhone" type="tel" maxlength="40" value="${esc(ed.editorTable.phone)}"></label>
      <label>Editor Message (supports paragraphs, italics, links)<textarea name="edMessageHtml" maxlength="12000">${esc(ed.editorTable.messageHtml)}</textarea></label>
     </div>
    </section>

    <section class="pubCard">
     <div class="toolbar"><h3>On Repeat (Optional Music Feature)</h3><label class="agree"><input type="checkbox" name="orEnabled" ${ed.onRepeat.enabled?'checked':''}> Include On Repeat</label></div>
     <p class="pubPromptNote">${esc(cfg.prompts?.onRepeat||SEEDS_DEFAULTS.CONFIG.prompts.onRepeat)}</p>
     <div class="fields">
      <label>Song Title<input name="orSongTitle" maxlength="140" value="${esc(ed.onRepeat.songTitle)}"></label>
      <label>Artist<input name="orArtist" maxlength="140" value="${esc(ed.onRepeat.artist)}"></label>
      <label>Cover Artwork URL (HTTPS)<input name="orCover" type="url" value="${esc(ed.onRepeat.cover)}"></label>
      <label>Spotify Link<input name="orSpotify" type="url" value="${esc(ed.onRepeat.spotify)}"></label>
      <label>Apple Music Link<input name="orApple" type="url" value="${esc(ed.onRepeat.apple)}"></label>
      <label>YouTube Link<input name="orYoutube" type="url" value="${esc(ed.onRepeat.youtube)}"></label>
      <label>Other Streaming Link<input name="orOther" type="url" value="${esc(ed.onRepeat.other)}"></label>
      <label>Short Personal Commentary<textarea name="orCommentary" maxlength="4000">${esc(ed.onRepeat.commentary)}</textarea></label>
     </div>
    </section>

    <section class="pubCard">
     <div class="toolbar"><h3>A Verse I’m Carrying (Optional Scripture Feature)</h3><label class="agree"><input type="checkbox" name="vcEnabled" ${ed.verseCarrying.enabled?'checked':''}> Include A Verse I’m Carrying</label></div>
     <p class="pubPromptNote">${esc(cfg.prompts?.verseCarrying||SEEDS_DEFAULTS.CONFIG.prompts.verseCarrying)}</p>
     <div class="fields">
      <label>Scripture Reference<input name="vcRef" maxlength="120" value="${esc(ed.verseCarrying.reference)}" placeholder="e.g. Psalm 23:1–3"></label>
      <label>Bible Translation<input name="vcTrans" maxlength="40" value="${esc(ed.verseCarrying.translation)}" placeholder="e.g. ESV, NIV, KJV"></label>
      <label>Scripture Text<textarea name="vcText" maxlength="2500">${esc(ed.verseCarrying.text)}</textarea></label>
      <label>Optional Commentary<textarea name="vcCommentary" maxlength="4000">${esc(ed.verseCarrying.commentary)}</textarea></label>
     </div>
    </section>

    ${ed.customSections.length?`<section class="pubCard"><h3>Custom Recurring Sections</h3>${ed.customSections.map((cs,idx)=>`<div class="entry"><div><label class="agree"><input type="checkbox" name="cs_on_${idx}" ${cs.enabled?'checked':''}> <strong>${esc(cs.title)}</strong></label><textarea name="cs_html_${idx}" maxlength="6000">${esc(cs.html||'')}</textarea></div></div>`).join('')}</section>`:''}
   </div>

   <aside class="pubSideSettings">
    <section class="pubCard">
     <h3>Design &amp; Cover</h3>
     <div class="fields oneCol">
      <label>Cover Tone<select name="tone">${['Orange','Lilac','Plum','Milk'].map(t=>`<option ${ed.tone===t?'selected':''}>${t}</option>`).join('')}</select></label>
      <label>Masthead<select name="masthead">${['Varsity','Old English'].map(m=>`<option ${ed.masthead===m?'selected':''}>${m}</option>`).join('')}</select></label>
      <label>Cover Image (HTTPS URL)<input id="pubCoverUrl" name="cover" type="url" value="${esc(ed.cover)}" oninput="updatePhotoPreview('pubCoverPreview',this.value)"></label>
      <div id="pubCoverPreview" class="coverMini">${ed.cover?`<img src="${esc(safeImage(ed.cover))}" alt="Cover">`:'<span class="mono">No custom cover image</span>'}</div>
      <label>Upload Cover Crop (JPEG/PNG/WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="openPortraitCropper(this,'pubCoverPreview','pubCoverUrl',d=>{pubState.current.cover=d})"></label>
      <label>Social Preview Title Override (optional)<input name="seoTitle" maxlength="140" value="${esc(ed.seoTitle||'')}" placeholder="${esc(ed.title||'Article title')}"></label>
      <label>Social Preview Description Override (optional)<textarea name="seoDescription" maxlength="320" placeholder="${esc(ed.summary||'Archive introduction')}">${esc(ed.seoDescription||'')}</textarea></label>
      <label>Social Card Mode<select name="seoImageMode"><option value="auto" ${ed.seoImageMode!=='custom'?'selected':''}>Automatic SEEDS Sharing Card</option><option value="custom" ${ed.seoImageMode==='custom'?'selected':''}>Custom Sharing Image URL</option></select></label>
      <label>Custom Social Image (HTTPS URL)<input name="seoImage" type="url" value="${esc(ed.seoImage||'')}"></label>
     </div>
    </section>

    <section class="pubCard">
     <h3>Contributor Snapshot</h3>
     <label>Select Existing Profile<select name="contribProfileId" onchange="applyContributorProfile(this.value)"><option value="">Enter manually below</option>${pubState.contributors.map(p=>`<option value="${esc(p.id)}" ${ed.contributor.profileId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
     <label>Author’s Full Name<input name="contribName" required maxlength="120" value="${esc(ed.contributor.name)}"></label>
     <div id="pubContribPreview" class="portraitBox small">${portraitImg(ed.contributor)}</div>
     <label>Author Portrait Upload<input type="file" accept="image/jpeg,image/png,image/webp" onchange="openPortraitCropper(this,'pubContribPreview','pubContribPhotoUrl',d=>{pubState.current.contributor.photo=d})"></label>
     <label>Author Photo HTTPS URL<input id="pubContribPhotoUrl" name="contribPhoto" type="url" value="${esc(ed.contributor.photo)}"></label>
     <label>Short Biography<textarea name="contribBio" maxlength="2000">${esc(ed.contributor.bio)}</textarea></label>
     <label>Optional Contact Details<input name="contribContact" maxlength="180" value="${esc(ed.contributor.contact)}"></label>
     <label>Social Links (Label | https://...)<textarea name="contribSocials" maxlength="1000">${esc((ed.contributor.socialLinks||[]).map(l=>`${l.label||'Link'} | ${l.url}`).join('\n'))}</textarea></label>
    </section>

    <section class="pubCard">
     <h3>Editorial Credits</h3>
     <p class="mono">Preserved historically on this edition.</p>
     ${pubState.contributors.filter(p=>p.active).map(p=>{
      const existingCredit=(ed.editorialCredits||[]).find(c=>c.profileId===p.id);
      const role=existingCredit?.role||p.groupRoles?.editorial||p.role||'Editor';
      return `<div class="groupAssignRow"><label class="agree"><input type="checkbox" name="credit_${esc(p.id)}" ${existingCredit?'checked':''}> ${esc(p.name)}</label><input name="crole_${esc(p.id)}" value="${esc(role)}" maxlength="80"></div>`;
     }).join('')||'<p>Add contributor or editorial profiles in SEEDS Publisher → Contributors.</p>'}
    </section>

    <section class="pubCard">
     <h3>Section Order &amp; Visibility</h3>
     ${ed.sectionOrder.map((sec,idx)=>`<div class="secOrderRow" data-sec="${esc(sec)}">
      <label class="agree"><input type="checkbox" name="vis_${esc(sec)}" ${ed.hiddenSections.includes(sec)?'':'checked'}> ${esc(sectionNames[sec]||sec)}</label>
      <div><button type="button" class="under" onclick="movePubSection(${idx},-1)" ${idx===0?'disabled':''}>↑</button> <button type="button" class="under" onclick="movePubSection(${idx},1)" ${idx===ed.sectionOrder.length-1?'disabled':''}>↓</button></div>
     </div>`).join('')}
    </section>

    <section class="pubCard">
     <h3>Blog publication</h3>
     <label>Release date in Regina<input name="scheduledDate" type="date" value="${esc(ed.scheduledDate)}"></label>
     <label>Release time in Regina<input name="releaseTime" type="time" value="${esc(ed.releaseTime||'08:00')}"></label>
     <label>Next morning email<select name="alertAudience">
      <option value="">Blog only</option>
      <option value="list" ${ed.alertAudience==='list'?'selected':''}>Selected list</option>
      <option value="all" ${ed.alertAudience==='all'?'selected':''}>All active subscribers</option>
     </select></label>
     <p class="mono">Manage the list under Subscriptions. Alerts include a summary and link at 9 to 10 am Regina time the day after release. Monthly subscribers receive at most one alert per month.</p>
     <label>Review / Editor Notes<textarea name="reviewNotes" maxlength="2000">${esc(ed.reviewNotes)}</textarea></label>
     <div class="actions"><button type="button" class="pill outline" onclick="scheduleCurrentEdition()">Schedule post</button></div>
    </section>
   </aside>
  </div>
 </form>`;
}

function pubFieldTouch(){schedulePubAutoSave()}

function applyEditorProfileToCurrent(pid){
 readPubFormIntoState();
 const p=pubState.contributors.find(x=>x.id===pid)||pubState.profiles.find(x=>x.id===pid);
 if(p){
  const pv=pubState.contributorPrivates[pid]||pubState.privates[pid]||{};
  pubState.current.editorTable.profileId=p.id;
  pubState.current.editorTable.name=p.name;
  pubState.current.editorTable.designation=p.groupRoles?.editorial||p.designation||p.role||'Editor';
  pubState.current.editorTable.photo=p.photo||'';
  pubState.current.editorTable.signature=p.name;
  pubState.current.editorTable.email=pv.showEmail?pv.email:(p.publicEmail||'');
  pubState.current.editorTable.phone=pv.showPhone?pv.phone:(p.publicPhone||'');
 }
 render();setTimeout(syncPubEditorDom,0);
}

function applyContributorProfile(pid){
 readPubFormIntoState();
 const p=pubState.contributors.find(x=>x.id===pid)||pubState.profiles.find(x=>x.id===pid);
 if(p){
  pubState.current.contributor={
   profileId:p.id,name:p.name,photo:p.photo||'',bio:p.bio||'',
   contact:p.publicEmail||'',socialLinks:clone(p.socialLinks||[])
  };
 }
 render();setTimeout(syncPubEditorDom,0);
}

function movePubSection(idx,delta){
 readPubFormIntoState();
 const arr=pubState.current.sectionOrder,j=idx+delta;
 if(j<0||j>=arr.length)return;
 [arr[idx],arr[j]]=[arr[j],arr[idx]];
 render();setTimeout(syncPubEditorDom,0);
}

function readPubFormIntoState(){
 const f=$('#pubForm');if(!f||!pubState.current)return pubState.current;
 const fd=new FormData(f);
 const ed=pubState.current;
 ed.title=String(fd.get('title')||'').trim();
 ed.subtitle=String(fd.get('subtitle')||'').trim();
 const rawId=String(fd.get('id')||'').trim();
 ed.id=ed.id&&pubState.issues.some(i=>i.id===ed.id)?ed.id:(slug(rawId||ed.title)||ed.id||'issue-'+(ed.issueNumber||1));
 ed.date=String(fd.get('date')||today()).trim();
 ed.issueNumber=Math.max(1,Number(fd.get('issueNumber')||1));
 ed.reference=String(fd.get('reference')||'').trim();
 ed.summary=String(fd.get('summary')||'').trim();
 ed.tone=tone(String(fd.get('tone')||'Orange'));
 ed.masthead=String(fd.get('masthead')||'Varsity')==='Old English'?'Old English':'Varsity';
 const covUrl=safeImage(fd.get('cover'));if(covUrl||!ed.cover)ed.cover=covUrl;
 ed.seoTitle=String(fd.get('seoTitle')||'').trim();
 ed.seoDescription=String(fd.get('seoDescription')||'').trim();
 ed.seoImageMode=String(fd.get('seoImageMode')||'auto')==='custom'?'custom':'auto';
 ed.seoImage=safeImage(fd.get('seoImage'));

 const edHtml=$('#pubRichEditor')?.innerHTML||ed.article.html;
 ed.article.html=letterMarkup(edHtml);
 ed.article.blocks=readLetter(ed.article.html).blocks;
 ed.article.referencesHtml=sanitizeInlineHtml(fd.get('referencesHtml'));

 ed.editorTable={
  ...ed.editorTable,
  enabled:Boolean(fd.get('edEnabled')),
  profileId:String(fd.get('edProfileId')||''),
  name:String(fd.get('edName')||'').trim(),
  designation:String(fd.get('edDesignation')||'').trim(),
  editorialTitle:String(fd.get('edTitle')||'').trim(),
  date:String(fd.get('edDate')||ed.date),
  signature:String(fd.get('edSignature')||'').trim(),
  email:String(fd.get('edEmail')||'').trim(),
  phone:String(fd.get('edPhone')||'').trim(),
  messageHtml:sanitizeInlineHtml(fd.get('edMessageHtml'))
 };

 const cPhotoInput=safeImage(fd.get('contribPhoto'));
 const cLinks=String(fd.get('contribSocials')||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
  const parts=l.split('|');const url=parts.length>1?https(parts.slice(1).join('|').trim()):https(parts[0]);
  return url?{label:(parts.length>1?parts[0].trim():'Profile').slice(0,40),url}:null;
 }).filter(Boolean);
 ed.contributor={
  profileId:String(fd.get('contribProfileId')||''),
  name:String(fd.get('contribName')||'').trim(),
  photo:cPhotoInput||safeImage(ed.contributor.photo),
  bio:String(fd.get('contribBio')||'').trim(),
  contact:String(fd.get('contribContact')||'').trim(),
  socialLinks:cLinks
 };
 ed.author=ed.contributor.name||'Rebirth Worship';

 ed.onRepeat={
  enabled:Boolean(fd.get('orEnabled')),
  songTitle:String(fd.get('orSongTitle')||'').trim(),
  artist:String(fd.get('orArtist')||'').trim(),
  cover:safeImage(fd.get('orCover')),
  spotify:https(fd.get('orSpotify')),
  apple:https(fd.get('orApple')),
  youtube:https(fd.get('orYoutube')),
  other:https(fd.get('orOther')),
  commentary:String(fd.get('orCommentary')||'').trim()
 };
 ed.verseCarrying={
  enabled:Boolean(fd.get('vcEnabled')),
  reference:String(fd.get('vcRef')||'').trim(),
  translation:String(fd.get('vcTrans')||'').trim(),
  text:String(fd.get('vcText')||'').trim(),
  commentary:String(fd.get('vcCommentary')||'').trim()
 };
 ed.customSections=(ed.customSections||[]).map((cs,idx)=>({
  ...cs,enabled:Boolean(fd.get('cs_on_'+idx)),html:sanitizeInlineHtml(fd.get('cs_html_'+idx))
 }));
 ed.editorialCredits=pubState.contributors.filter(p=>p.active&&fd.get('credit_'+p.id)).map(p=>({
  profileId:p.id,name:p.name,role:String(fd.get('crole_'+p.id)||p.role||'Editor').trim()
 }));
 ed.hiddenSections=ed.sectionOrder.filter(sec=>!fd.get('vis_'+sec));
 ed.alertAudience=String(fd.get('alertAudience')||'');
 ed.releaseTime=String(fd.get('releaseTime')||'08:00');
 ed.scheduledDate=String(fd.get('scheduledDate')||'').trim();
 ed.reviewNotes=String(fd.get('reviewNotes')||'').trim();
 return ed;
}

function validateEditionForPublish(ed){
 if(!ed.title)throw Error('Add an edition title.');
 if(!ed.contributor?.name)throw Error('Add the contributor’s full name.');
 if(!ed.summary)throw Error('Add a brief archive summary.');
 if(!ed.article?.blocks?.length)throw Error('Write the principal article before publishing.');
 if(!/^\d{4}-\d\d-\d\d$/.test(ed.date))throw Error('Check the edition date.');
 if(ed.editorTable?.enabled&&!ed.editorTable?.name)throw Error("Add the editor's name in From the Editor's Table, or uncheck Include section.");
}

async function saveCurrentDraft(stage='draft'){
 try{
  const ed=readPubFormIntoState();
  if(!ed.id)ed.id='draft-'+Date.now();
  ed.workflowStage=stage;
  const saved=await SEEDS_DB.saveDraft(ed);
  await SEEDS_DB.saveRevision(saved,stage==='editorial_review'?'Sent to review':'Draft saved');
  pubState.current=saved;
  localStorage.removeItem('rw-pub-autosave');
  await loadPublisherData(true);
  notify(stage==='editorial_review'?'Moved to Editorial review.':'Draft saved.');
 }catch(e){notify(errorMsg(e))}
}

async function scheduleCurrentEdition(){
 try{
  const ed=readPubFormIntoState();
  validateEditionForPublish(ed);
  if(!ed.scheduledDate)throw Error('Pick a Web Schedule Date first.');
  if(new Date(ed.scheduledDate+'T'+ed.releaseTime+':00-06:00')<=new Date())throw Error('Choose a future release in Regina.');
  ed.autoRelease=true;
  ed.date=ed.scheduledDate;
  ed.workflowStage='scheduled';ed.status='scheduled';
  const saved=await SEEDS_DB.publishIssue(ed,'scheduled');
  if(pubState.drafts.some(d=>d.id===saved.id))await SEEDS_DB.deleteDraft(saved.id);
  await loadPublisherData(true);
  pubState.view='scheduled';
  render();notify('Edition scheduled for '+ed.scheduledDate+'.');
 }catch(e){notify(errorMsg(e))}
}

async function publishCurrentEdition(){
 try{
  const ed=readPubFormIntoState();
  validateEditionForPublish(ed);
  if(!confirm(`Publish SEEDS Issue #${ed.issueNumber}: "${ed.title}" to the live website?`))return;
  ed.workflowStage='published';ed.status='published';
  const isNewIssue=!pubState.issues.some(i=>i.id===ed.id);
  const saved=await SEEDS_DB.publishIssue(ed,'published');
  if(pubState.drafts.some(d=>d.id===saved.id))await SEEDS_DB.deleteDraft(saved.id);
  if(isNewIssue&&pubState.config){
   const cfg=clone(pubState.config);
   cfg.nextIssueNumber=Math.max(Number(cfg.nextIssueNumber||1),Number(saved.issueNumber||1)+1);
   await SEEDS_DB.saveConfig(cfg);
  }
  localStorage.removeItem('rw-pub-autosave');
  await loadPublisherData(true);
  pubState.view='published';
  render();notify('Edition published live.');
 }catch(e){notify(errorMsg(e))}
}

function previewCurrentEdition(){
 try{const ed=readPubFormIntoState();pop(read(ed,true))}catch(e){notify(errorMsg(e))}
}

function downloadCurrentEditionHtml(){
 try{
  const ed=readPubFormIntoState();
  saveFile((ed.id||'SEEDS-issue')+'.html',letterFile({...ed,author:ed.contributor.name,html:ed.article.html}));
 }catch(e){notify(errorMsg(e))}
}

function pubDraftsView(){
 const rows=pubState.drafts;
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Drafts.</h1></div><button class="pill" onclick="startNewPublication()">New draft</button></div>
  ${rows.map(d=>`<div class="entry"><div><strong>${esc(d.title||'Untitled draft')}</strong><small>Issue #${d.issueNumber||'?'} · ${esc(d.contributor?.name||'No contributor')} · ${esc(d.workflowStage||'draft')} · Updated ${d.updatedAt?new Date(d.updatedAt).toLocaleString():'—'}</small></div><div class="actions"><button class="under" onclick="openDraftInEditor('${esc(d.id)}')">Open</button><button class="under" onclick="duplicatePubItem('${esc(d.id)}','draft')">Duplicate</button><button class="under" onclick="removePubDraft('${esc(d.id)}')">Delete</button></div></div>`).join('')||'<p>No drafts in Firestore.</p>'}
  ${pubState.revs.length?`<div class="pubCard"><h3>Recent Revision History</h3>${pubState.revs.slice(0,12).map(r=>`<div class="entry"><div><strong>${esc(r.title||r.sourceId)}</strong><small>${esc(r.revLabel||'Snapshot')} · ${r.savedAt?new Date(r.savedAt).toLocaleString():''}</small></div><button class="under" onclick="restorePubRevision('${esc(r.id)}')">Load into editor</button></div>`).join('')}</div>`:''}`;
}

function openDraftInEditor(id){
 const d=pubState.drafts.find(x=>x.id===id);if(!d)return;
 pubState.current=hydrateEdition(d);pubState.undoStack=[];pubState.redoStack=[];pubState.view='create';
 render();setTimeout(syncPubEditorDom,0);
}
function openIssueInEditor(id){
 const i=pubState.issues.find(x=>x.id===id);if(!i)return;
 pubState.current=hydrateEdition(i);pubState.undoStack=[];pubState.redoStack=[];pubState.view='create';
 render();setTimeout(syncPubEditorDom,0);
}
function restorePubRevision(rid){
 const r=pubState.revs.find(x=>x.id===rid);if(!r)return;
 pubState.current=hydrateEdition(r);pubState.view='create';render();setTimeout(syncPubEditorDom,0);notify('Revision loaded into editor.');
}
function duplicatePubItem(id,kind){
 const src=(kind==='draft'?pubState.drafts:pubState.issues).find(x=>x.id===id);if(!src)return;
 const copy=hydrateEdition(src);
 copy.publishedAt='';copy.alertAudience='';copy.autoRelease=false;copy.scheduledDate='';copy.id='';copy.status='draft';copy.workflowStage='draft';
 copy.issueNumber=Number(pubState.config?.nextIssueNumber||1);copy.title=copy.title+' (Copy)';
 pubState.current=copy;pubState.view='create';render();setTimeout(syncPubEditorDom,0);
}
async function removePubDraft(id){
 if(!confirm('Delete this draft permanently?'))return;
 try{await SEEDS_DB.deleteDraft(id);await loadPublisherData(true);render();notify('Draft deleted.')}catch(e){notify(errorMsg(e))}
}

function pubSubmissionsView(){
 const portalBase=location.origin+location.pathname+'#/seeds/submit/';
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Contributor submissions.</h1></div><div class="actions"><label class="pill outline fileBtn">Import contributor HTML<input type="file" hidden accept=".htm,.html" onchange="importHtmlToNewEdition(this)"></label><button class="pill" onclick="createInviteLinkForm()">New invitation link</button></div></div>
  <div class="pubCard"><h3>Active Invitation Links</h3>
   ${pubState.invites.map(inv=>`<div class="entry"><div><strong>${esc(inv.label||'Contributor invite')}</strong><small>Status: ${esc(inv.status)} · Expires ${esc(inv.expiresAt||'No expiry')}${inv.promptNote?' · '+esc(inv.promptNote):''}</small></div><div class="actions"><button class="under" onclick="copyText('${esc(portalBase+inv.token)}')">Copy link</button>${inv.status==='active'?`<button class="under" onclick="revokePubInvite('${esc(inv.token)}')">Revoke</button>`:''}</div></div>`).join('')||'<p>No invitation links created yet. Create a link so contributors can submit writing without an administrator password.</p>'}
  </div>
  <h3>Submitted Articles</h3>
  ${pubState.subs.map(s=>`<div class="entry"><div><strong>${esc(s.title||'Untitled submission')}</strong><small>By ${esc(s.author||'Unknown')} · ${s.submittedAt?new Date(s.submittedAt).toLocaleString():''} · Status: <strong>${esc(s.status)}</strong></small></div><div class="actions"><button class="under" onclick="previewSubmissionModal('${esc(s.id)}')">Preview</button><button class="pill outline" onclick="importSubmissionIntoDraft('${esc(s.id)}')">Import to draft</button>${s.status==='pending'?`<button class="under" onclick="markSubmission('${esc(s.id)}','declined')">Decline</button>`:''}</div></div>`).join('')||'<p>No contributor submissions received yet.</p>'}`;
}

function createInviteLinkForm(){
 pop(`<form id="invForm" onsubmit="event.preventDefault();submitNewInvite()"><h2>Create contributor invitation link</h2>
  <p>Contributors open this link at <code>#/seeds/submit/&lt;token&gt;</code> and submit their piece directly without any admin password.</p>
  <label>Contributor name or issue label<input name="label" required maxlength="140" placeholder="e.g. October issue — Grace"></label>
  <label>Expiration date (optional)<input name="expiresAt" type="date" value=""></label>
  <label>Personal note displayed to contributor (optional)<textarea name="promptNote" maxlength="1000"></textarea></label>
  <div class="actions"><button class="pill">Create secure link</button></div>
 </form>`);
}
async function submitNewInvite(){
 const fd=new FormData($('#invForm'));
 try{
  const token=await SEEDS_DB.createInvite(fd.get('label'),fd.get('expiresAt'),fd.get('promptNote'));
  $('#pop').close();await loadPublisherData(true);render();
  copyText(location.origin+location.pathname+'#/seeds/submit/'+token);
 }catch(e){notify(errorMsg(e))}
}
async function revokePubInvite(token){
 const inv=pubState.invites.find(i=>i.token===token);if(!inv)return;
 if(!confirm('Revoke this contributor invitation link?'))return;
 try{await SEEDS_DB.setInviteStatus(inv,'revoked');await loadPublisherData(true);render();notify('Invite revoked.')}catch(e){notify(errorMsg(e))}
}
function previewSubmissionModal(id){
 const s=pubState.subs.find(x=>x.id===id);if(!s)return;
 pop(read(hydrateEdition({...s,contributor:{name:s.author,bio:s.bio||'',photo:s.photo||'',contact:s.contact||'',socialLinks:s.socialLinks||[]}}),true));
}
async function importSubmissionIntoDraft(id){
 const s=pubState.subs.find(x=>x.id===id);if(!s)return;
 const ed=blankEdition(pubState.config);
 ed.title=s.title||'';ed.subtitle=s.subtitle||'';ed.reference=s.reference||'';ed.summary=s.summary||'';
 ed.contributor={profileId:'',name:s.author||'',photo:s.photo||'',bio:s.bio||'',contact:s.contact||'',socialLinks:s.socialLinks||[]};
 ed.author=s.author||'';
 ed.article={html:letterMarkup(s.html||'<p></p>'),blocks:readLetter(s.html||'<p></p>').blocks,referencesHtml:sanitizeInlineHtml(s.referencesHtml||''),supportingImages:[]};
 if(s.onRepeat?.songTitle||s.onRepeat?.commentary)ed.onRepeat={...ed.onRepeat,...s.onRepeat,enabled:true};
 if(s.verseCarrying?.reference||s.verseCarrying?.text)ed.verseCarrying={...ed.verseCarrying,...s.verseCarrying,enabled:true};
 ed.id=slug(ed.title)||'sub-'+Date.now();
 try{
  if(s.status==='pending')await SEEDS_DB.updateSubmissionStatus(s,'imported');
  await loadPublisherData(true);
 }catch{}
 pubState.current=ed;pubState.view='create';render();setTimeout(syncPubEditorDom,0);
 notify('Submission imported into Create post.');
}
async function markSubmission(id,status){
 const s=pubState.subs.find(x=>x.id===id);if(!s)return;
 try{await SEEDS_DB.updateSubmissionStatus(s,status);await loadPublisherData(true);render();notify('Submission marked '+status+'.')}catch(e){notify(errorMsg(e))}
}

async function importHtmlToNewEdition(el){
 const file=el.files?.[0];if(!file)return;
 try{
  if(file.size>240000)throw Error('Choose an HTML file under 240 KB.');
  const {blocks,meta}=readLetter(await file.text());
  if(!blocks.length)throw Error('No readable article found.');
  const ed=blankEdition(pubState.config);
  ed.title=meta.title||'';ed.subtitle=meta.subtitle||'';ed.reference=meta.reference||'';
  ed.summary=meta.summary||'';ed.date=meta.date||today();ed.tone=tone(meta.tone);
  ed.contributor={profileId:'',name:meta.author||'',photo:'',bio:meta.bio||'',contact:meta.contact||'',socialLinks:[]};
  ed.article={html:cleanBlocks(blocks),blocks,referencesHtml:'',supportingImages:[]};
  if(meta['onrepeat-title']||meta['onrepeat-note'])ed.onRepeat={...ed.onRepeat,enabled:true,songTitle:meta['onrepeat-title']||'',artist:meta['onrepeat-artist']||'',spotify:meta['onrepeat-spotify']||'',apple:meta['onrepeat-apple']||'',youtube:meta['onrepeat-youtube']||'',other:meta['onrepeat-other']||'',commentary:meta['onrepeat-note']||''};
  if(meta['verse-ref']||meta['verse-text'])ed.verseCarrying={...ed.verseCarrying,enabled:true,reference:meta['verse-ref']||'',translation:meta['verse-trans']||'',text:meta['verse-text']||'',commentary:meta['verse-note']||''};
  ed.id=slug(ed.title)||'import-'+Date.now();
  pubState.current=ed;pubState.view='create';render();setTimeout(syncPubEditorDom,0);notify('HTML imported into editor.');
 }catch(e){notify(errorMsg(e))}finally{el.value=''}
}

function pubReviewView(){
 const list=pubState.drafts.filter(d=>d.workflowStage==='editorial_review');
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Editorial review.</h1></div></div>
  ${list.map(d=>`<div class="pubCard"><div class="toolbar"><div><strong>Issue #${d.issueNumber}: ${esc(d.title||'Untitled')}</strong><small>Contributor: ${esc(d.contributor?.name||'—')}</small></div><div class="actions"><button class="under" onclick="pop(read(hydrateEdition(pubState.drafts.find(x=>x.id==='${esc(d.id)}')),true))">Preview</button><button class="under" onclick="openDraftInEditor('${esc(d.id)}')">Open in editor</button><button class="pill" onclick="approveReviewPublish('${esc(d.id)}')">Approve &amp; publish</button></div></div>${d.reviewNotes?`<p class="mono">Notes: ${esc(d.reviewNotes)}</p>`:''}</div>`).join('')||'<p>No drafts currently awaiting editorial review.</p>'}`;
}
async function approveReviewPublish(id){
 const d=pubState.drafts.find(x=>x.id===id);if(!d)return;
 const ed=hydrateEdition(d);
 try{
  validateEditionForPublish(ed);
  if(!confirm(`Approve and publish Issue #${ed.issueNumber}: "${ed.title}"?`))return;
  ed.status='published';ed.workflowStage='published';
  await SEEDS_DB.publishIssue(ed,'published');
  await SEEDS_DB.deleteDraft(id);
  await loadPublisherData(true);render();notify('Edition approved and published.');
 }catch(e){notify(errorMsg(e))}
}

function pubScheduledView(){
 const list=pubState.issues.filter(i=>i.status==='scheduled').sort((a,b)=>(a.scheduledDate||'').localeCompare(b.scheduledDate||''));
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Scheduled publications.</h1></div></div>
  <p class="mono">Automatic releases require the Apps Script scheduler and run within about five minutes. Edit and schedule older manual entries to enable automatic release.</p>
  ${list.map(i=>`<div class="entry"><div><strong>Issue #${i.issueNumber}: ${esc(i.title)}</strong><small>${i.autoRelease?"Automatic":"Manual"} · ${esc(i.scheduledDate||i.date)} ${esc(i.releaseTime||"")} Regina · Email: ${esc(i.alertAudience||"off")} · ${esc(i.contributor?.name||i.author)}</small></div><div class="actions"><button class="under" onclick="openIssueInEditor('${esc(i.id)}')">Edit</button><button class="under" onclick="removePubIssue('${esc(i.id)}')">Delete</button><button class="pill" onclick="promoteScheduledIssue('${esc(i.id)}')">Publish now</button></div></div>`).join('')||'<p>No editions currently scheduled.</p>'}`;
}
async function promoteScheduledIssue(id){
 const i=pubState.issues.find(x=>x.id===id);if(!i)return;
 try{await SEEDS_DB.publishIssue({...i,status:'published',workflowStage:'published'},'published');await loadPublisherData(true);render();notify('Scheduled issue is now live.')}catch(e){notify(errorMsg(e))}
}

function pubPublishedView(){
 const list=pubState.issues.filter(i=>i.status==='published'||i.status==='archived');
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Published posts.</h1></div><button class="pill" onclick="startNewPublication()">Create edition</button></div>
  ${list.map(i=>`<div class="entry"><div><strong>Issue #${i.issueNumber||'—'}: ${esc(i.title)}</strong><small>${month(i.date)} · ${esc(i.contributor?.name||i.author)} · Status: ${esc(i.status)} · Link: #/seeds/${esc(i.id)}</small></div><div class="actions"><a class="under" href="#/seeds/${esc(i.id)}">Open</a><button class="under" onclick="copyText('${esc(location.origin+location.pathname+'#/seeds/'+i.id)}')">Copy link</button><button class="under" onclick="openIssueInEditor('${esc(i.id)}')">Edit</button><button class="under" onclick="toggleArchiveIssue('${esc(i.id)}')">${i.status==='archived'?'Restore':'Archive'}</button><button class="under" onclick="removePubIssue('${esc(i.id)}')">Delete</button></div></div>`).join('')||'<p>No published editions yet.</p>'}`;
}
async function toggleArchiveIssue(id){
 const i=pubState.issues.find(x=>x.id===id);if(!i)return;
 const next=i.status==='archived'?'published':'archived';
 try{await SEEDS_DB.publishIssue({...i,status:next},next);await loadPublisherData(true);render();notify(next==='archived'?'Issue archived.':'Issue restored.')}catch(e){notify(errorMsg(e))}
}
async function removePubIssue(id){
 const i=pubState.issues.find(x=>x.id===id);if(!i)return;
 if(!confirm(`Permanently delete SEEDS Issue #${i.issueNumber||'—'}: "${i.title||id}"? This cannot be undone.`))return;
 try{await SEEDS_DB.deleteIssue(id);await loadPublisherData(true);render();notify('Edition deleted.')}catch(e){notify(errorMsg(e))}
}

function pubContributorsView(){
 if(pubState.editingContributorId!==null)return pubContributorEditorForm();
 const map=new Map();
 for(const p of pubState.contributors){
  map.set(p.id,{key:p.id,contribId:p.id,name:p.name,photo:p.photo,bio:p.bio,groups:p.groups||['editorial'],issues:[]});
 }
 for(const i of pubState.issues.filter(x=>x.status==='published')){
  const key=i.contributor?.profileId||slug(i.contributor?.name||i.author||'');
  if(!key)continue;
  if(!map.has(key))map.set(key,{key,contribId:'',name:i.contributor?.name||i.author,photo:i.contributor?.photo||'',bio:i.contributor?.bio||'',groups:[],issues:[]});
  map.get(key).issues.push(i);
 }
 const list=[...map.values()].sort((a,b)=>b.issues.length-a.issues.length||a.name.localeCompare(b.name));
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher · Isolated SEEDS Roster</div><h1>Contributors.</h1></div><div class="actions"><button class="pill" onclick="openPubContributorForm('')">Add SEEDS profile</button>${DB.isOwner()?'<a class="pill outline" href="#/studio">Leadership People (Owner)</a>':''}</div></div>
  <p class="mono">SEEDS contributor and editorial profiles are stored separately in <code>seeds_contributors</code>. Rebirth Worship Council, members and private leadership contacts remain owner-only.</p>
  ${list.map(c=>`<div class="entry"><div class="entryMini">${portraitImg({name:c.name,photo:c.photo},'miniPortrait')}<div><strong>${esc(c.name)}</strong><small>${c.issues.length} published contribution${c.issues.length===1?'':'s'}${c.groups.length?' · '+esc(c.groups.join(', ')):''}</small></div></div><div class="actions">${c.contribId?`<button class="under" onclick="openPubContributorForm('${esc(c.contribId)}')">Edit</button><button class="under" onclick="removePubContributor('${esc(c.contribId)}')">Delete</button>`:''}<a class="under" href="#/contributor/${encodeURIComponent(c.key)}">Public profile ↗</a></div></div>`).join('')||'<p>No SEEDS contributor profiles yet. Click “Add SEEDS profile” to create one.</p>'}`;
}

function openPubContributorForm(id=''){
 pubState.editingContributorId=id;
 render();
}

function pubContributorEditorForm(){
 const existing=pubState.editingContributorId?pubState.contributors.find(p=>p.id===pubState.editingContributorId):null;
 const priv=existing?(pubState.contributorPrivates[existing.id]||{}):{};
 const p=existing||{id:'',name:'',photo:'',role:'Contributing Writer',department:'',designation:'',bio:'',socialLinks:[],groups:['editorial'],groupRoles:{editorial:'Contributing Writer'},displayOrder:pubState.contributors.length+1,active:true,isPublic:true};
 const linksText=(p.socialLinks||[]).map(l=>(l.label||'Link')+' | '+l.url).join('\n');
 return `<form id="pubPersonForm" class="pubCard" onsubmit="event.preventDefault();savePubContributor()">
  <div class="toolbar"><h3>${existing?'Edit':'Add'} SEEDS contributor / editorial profile</h3><button type="button" class="under" onclick="pubState.editingContributorId=null;render()">Cancel</button></div>
  <div class="portraitEditRow">
   <div id="pubPersonPhotoPreview" class="portraitBox">${portraitImg(p)}</div>
   <div>
    <label>Photograph (JPEG, PNG or WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="openPortraitCropper(this,'pubPersonPhotoPreview','pubPersonPhotoUrl')"></label>
    <label>Or photograph HTTPS link<input id="pubPersonPhotoUrl" name="photo" type="url" value="${esc(p.photo)}" oninput="updatePhotoPreview('pubPersonPhotoPreview',this.value)"></label>
    <button type="button" class="under" onclick="clearPortraitField('pubPersonPhotoPreview','pubPersonPhotoUrl')">Remove photograph</button>
   </div>
  </div>
  <div class="fields">
   <label>Full name<input name="name" required maxlength="140" value="${esc(p.name)}"></label>
   <label>SEEDS Editorial role<select name="editorialRole">${SEEDS_DEFAULTS.EDITORIAL_ROLES.map(r=>`<option ${(p.groupRoles?.editorial||p.role)===r?'selected':''}>${esc(r)}</option>`).join('')}</select></label>
   <label>Primary position / title<input name="role" maxlength="140" value="${esc(p.role)}"></label>
   <label>Display order<input name="displayOrder" type="number" min="1" max="999" value="${esc(p.displayOrder||1)}"></label>
   <label>Public editorial fun fact<textarea name="funFact" maxlength="240">${esc(p.funFact||'')}</textarea></label>
   <label>Biography<textarea name="bio"  maxlength="2500">${esc(p.bio)}</textarea></label>
   <label>Social links (Label | https://...)<textarea name="socialLinks" maxlength="1500">${esc(linksText)}</textarea></label>
   <label>Private email (optional, SEEDS-only)<input name="email" type="email" maxlength="180" value="${esc(priv.email||'')}"></label>
   <label>Private telephone (optional, SEEDS-only)<input name="phone" type="tel" maxlength="40" value="${esc(priv.phone||'')}"></label>
  </div>
  <div class="toolbar">
   <label class="agree"><input type="checkbox" name="inEditorial" ${(p.groups||[]).includes('editorial')?'checked':''}> List on SEEDS Editorial Team page</label>
   <label class="agree"><input type="checkbox" name="showEmail" ${priv.showEmail?'checked':''}> Show email publicly</label>
   <label class="agree"><input type="checkbox" name="active" ${p.active?'checked':''}> Active</label>
   <label class="agree"><input type="checkbox" name="isPublic" ${p.isPublic?'checked':''}> Publicly visible</label>
  </div>
  <div class="actions"><button class="pill">Save SEEDS profile</button><button type="button" class="under" onclick="pubState.editingContributorId=null;render()">Cancel</button></div>
 </form>`;
}

async function savePubContributor(){
 const f=$('#pubPersonForm');if(!f||!f.reportValidity())return;
 const fd=new FormData(f);
 const existing=pubState.editingContributorId?pubState.contributors.find(p=>p.id===pubState.editingContributorId):null;
 const name=String(fd.get('name')||'').trim();
 const id=existing?.id||(slug(name)||'member')+'-'+Date.now().toString(36).slice(-4);
 const photoVal=String(f.dataset.uploadedPhoto||fd.get('photo')||'').trim();
 const photo=safeImage(photoVal);
 if(photoVal&&!photo){notify('Enter a valid HTTPS image URL or upload a JPEG/PNG/WebP image.');return}
 if(fd.get('inEditorial')&&fd.get('active')&&fd.get('isPublic')&&(!name||name.includes('@')||!String(fd.get('funFact')||'').trim()))return notify('Enter a public name and a short fun fact.');
 const groups=new Set(existing?.groups||[]);
 if(fd.get('inEditorial'))groups.add('editorial');else groups.delete('editorial');
 const groupRoles={...(existing?.groupRoles||{})};
 const edRole=String(fd.get('editorialRole')||'Contributing Writer').trim();
 if(groups.has('editorial'))groupRoles.editorial=edRole;
 const socialLinks=String(fd.get('socialLinks')||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
  const parts=l.split('|');const url=parts.length>1?https(parts.slice(1).join('|').trim()):https(parts[0]);
  return url?{label:(parts.length>1?parts[0].trim():'Profile').slice(0,40),url}:null;
 }).filter(Boolean);
 const pub={
  ...(existing||{}),
  id,name,photo,funFact:String(fd.get('funFact')||'').trim(),
  role:String(fd.get('role')||edRole).trim(),
  bio:String(fd.get('bio')||'').trim(),
  socialLinks,groups:[...groups],groupRoles,
  displayOrder:Math.max(1,Number(fd.get('displayOrder')||1)),
  active:Boolean(fd.get('active')),
  isPublic:Boolean(fd.get('isPublic'))
 };
 const priv={
  ...(existing?(pubState.contributorPrivates[existing.id]||{}):{}),
  email:String(fd.get('email')||'').trim(),
  phone:String(fd.get('phone')||'').trim(),
  showEmail:Boolean(fd.get('showEmail')),
  showPhone:Boolean(existing?(pubState.contributorPrivates[existing.id]?.showPhone):false)
 };
 try{
  await SEEDS_DB.saveContributor(pub,priv);
  pubState.editingContributorId=null;
  await loadPublisherData(true);render();notify('SEEDS profile saved.');
 }catch(e){notify(errorMsg(e))}
}

async function removePubContributor(id){
 const p=pubState.contributors.find(x=>x.id===id);if(!p)return;
 if(!confirm(`Remove SEEDS profile for "${p.name}"? Previously published editions preserve their historical snapshot.`))return;
 try{await SEEDS_DB.deleteContributor(id);await loadPublisherData(true);render();notify('SEEDS profile removed.')}catch(e){notify(errorMsg(e))}
}

function pubEditorialTeamView(){
 const members=pubState.contributors.filter(p=>(p.groups||[]).includes('editorial'));
 const allProfs=pubState.contributors;
 const cfg=pubState.config||SEEDS_DEFAULTS.CONFIG;
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher · Access &amp; Editorial</div><h1>Editorial team.</h1></div><div class="actions"><button class="pill" onclick="openManagingEditorForm('')">Add Managing Editor</button><button class="pill outline" onclick="pubState.view='contributors';openPubContributorForm('')">Add Editorial Profile</button>${DB.isOwner()?'<a class="pill outline" href="#/studio">Leadership People (Owner)</a>':''}</div></div>
  ${DB.isOwner()&&!pubState.editorsInitialized?`<div class="pubCard meOwnerCard"><div class="toolbar"><div><h3>One-Time Initialization: Existing Managing Editors</h3><p>Create persistent Firestore authorization records in <code>seeds_admins</code> for <strong>ifynicoleasimole@gmail.com</strong> and <strong>egheomachristabel@gmail.com</strong>. This action is protected by a one-time sentinel and cannot resurrect removed editors afterward.</p></div><button type="button" class="pill" onclick="runInitializeDefaultEditors()">Initialize default editors</button></div></div>`:''}
  ${pubState.editingEditor!==null?pubManagingEditorForm():''}
  <div class="pubCard">
   <div class="toolbar"><div><h3>Managing Editors &amp; Administrators</h3><p>Use Add Managing Editor to grant Google sign-in. Add Editorial Profile creates a public credit without granting access. Suspend or revoke access when an assignment ends. Only the owner can restore access.</p></div></div>
   <div class="meCard meOwnerCard">
    <div class="entryMini">${portraitImg({name:'Rebirth Worship',photo:''},'miniPortrait')}<div><strong>Rebirth Worship (Permanent Owner)</strong><small>${esc(OWNER)} · Full site &amp; SEEDS ownership</small></div></div>
    <span class="statusPill owner">Permanent Owner · Protected</span>
   </div>
   ${pubState.managingEditors.map(me=>{
    const isActive=me.status==='active';
    return `<div class="meCard">
     <div class="entryMini">${portraitImg({name:me.name||me.email,photo:me.photo},'miniPortrait')}<div><strong>${esc(me.name||me.email)}</strong><small>${esc(me.email)}${me.addedBy?' · Added by '+esc(me.addedBy):''}</small>${me.bio?`<p class="meBio">${esc(me.bio)}</p>`:''}</div></div>
     <div class="actions">
      <span class="statusPill ${esc(me.status||'active')}">${esc(me.status||'active')}</span>
      ${isActive||DB.isOwner()?`<button type="button" class="under" onclick="openManagingEditorForm('${esc(me.email)}')">Edit</button>`:''}
      ${isActive?`<button type="button" class="under" onclick="setManagingEditorStatus('${esc(me.email)}','suspended')">Suspend</button><button type="button" class="under" onclick="removeManagingEditorAction('${esc(me.email)}')">Remove access</button>`:(DB.isOwner()?`<button type="button" class="under" onclick="setManagingEditorStatus('${esc(me.email)}','active')">Reinstate</button>`:`<span class="mono">Owner reinstatement required</span>`)}
     </div>
    </div>`;
   }).join('')||'<p class="mono">No Managing Editors registered in Firestore yet. Click “Initialize default editors” (owner one-time setup) or “Add Managing Editor”.</p>'}
  </div>
  <div class="pubCard"><h3>Default Editor for “From the Editor’s Table”</h3>
   <p>Every newly created monthly edition pre-fills this editor automatically (can still be overridden per issue; past issues keep their original historical editor details).</p>
   <div class="search">
    <select id="defaultEditorSel">${['',...allProfs.map(p=>p.id)].map(id=>{
     const p=allProfs.find(x=>x.id===id);
     return `<option value="${esc(id)}" ${cfg.defaultEditorId===id?'selected':''}>${p?esc(p.name+' — '+(p.groupRoles?.editorial||p.role||'Member')):'None selected (enter manually per issue)'}</option>`;
    }).join('')}</select>
    <button class="pill" onclick="saveDefaultEditor()">Save default editor</button>
   </div>
  </div>
  <h3>Public SEEDS Editorial Team Members</h3>
  ${members.map(m=>`<div class="entry"><div class="entryMini">${portraitImg(m,'miniPortrait')}<div><strong>${esc(m.name)}</strong><small>${esc(m.groupRoles?.editorial||m.role||'Editorial team')} · ${m.active?'Active':'Inactive'} · ${m.isPublic?'Public':'Private'}</small></div></div><div class="actions"><select onchange="updateEditorialRole('${esc(m.id)}',this.value)">${SEEDS_DEFAULTS.EDITORIAL_ROLES.map(r=>`<option ${(m.groupRoles?.editorial||m.role)===r?'selected':''}>${esc(r)}</option>`).join('')}</select><button type="button" class="under" onclick="pubState.view='contributors';openPubContributorForm('${esc(m.id)}')">Edit</button><a class="under" href="#/people/${esc(m.id)}">Profile ↗</a></div></div>`).join('')||'<p>No members assigned to SEEDS Editorial team yet. Add a Managing Editor with the public listing checkbox checked, or click “Add Editorial Profile”.</p>'}`;
}

async function runInitializeDefaultEditors(){
 if(!confirm('Run one-time initialization for ifynicoleasimole@gmail.com and egheomachristabel@gmail.com? This creates persistent Firestore authorization records in seeds_admins and locks the initializer permanently.'))return;
 try{
  const res=await SEEDS_DB.initializeDefaultEditors();
  await loadPublisherData(true);render();
  notify(`Initialized ${res.created.length} editor(s)${res.skipped.length?' ('+res.skipped.length+' already existed)':''}.`);
 }catch(e){notify(errorMsg(e))}
}

function openManagingEditorForm(email=''){
 pubState.editingEditor=String(email||'').trim().toLowerCase();
 render();
}

function pubManagingEditorForm(){
 const targetEmail=pubState.editingEditor;
 const existing=targetEmail?pubState.managingEditors.find(m=>m.email===targetEmail):null;
 const me=existing||{email:'',name:'',photo:'',bio:'',status:'active',profileId:''};
 const isLinked=Boolean(me.profileId&&pubState.contributors.some(p=>p.id===me.profileId));
 const linked=pubState.contributors.find(p=>p.id===me.profileId);
 const listOnTeam=Boolean(isLinked&&linked.isPublic&&linked.groups?.includes('editorial'));
 const canChangeStatus=existing&&(DB.isOwner()||existing.status==='active');
 return `<form id="meForm" class="pubCard meFormCard" onsubmit="event.preventDefault();saveManagingEditorForm()">
  <div class="toolbar"><h3>${existing?'Edit Managing Editor':'Add Managing Editor'}</h3><button type="button" class="under" onclick="pubState.editingEditor=null;render()">Cancel</button></div>
  <p class="mono">This Google account will have full SEEDS access, including publishing, subscribers, campaigns and editor management. Main website administration stays with Rebirth Worship.</p>
  <div class="portraitEditRow">
   <div id="mePhotoPreview" class="portraitBox">${portraitImg({name:me.name||'ME',photo:me.photo})}</div>
   <div>
    <label>Photograph (optional, JPEG/PNG/WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="openPortraitCropper(this,'mePhotoPreview','mePhotoUrl')"></label>
    <label>Or photograph HTTPS URL (optional)<input id="mePhotoUrl" name="photo" type="url" value="${esc(me.photo)}" oninput="updatePhotoPreview('mePhotoPreview',this.value)"></label>
    <button type="button" class="under" onclick="clearPortraitField('mePhotoPreview','mePhotoUrl')">Remove photograph</button>
   </div>
  </div>
  <div class="fields">
   <label>Full name<input name="name" required maxlength="140" value="${esc(me.name)}" placeholder="e.g. Sarah Johnson"></label>
   <label>Gmail / Google account address<input name="email" type="email" required maxlength="180" value="${esc(me.email)}" placeholder="name@gmail.com" ${existing?'readonly':''}></label>
   <label>Biography (optional)<textarea name="bio" maxlength="2500" placeholder="Short editorial biography…">${esc(me.bio)}</textarea></label>
   ${canChangeStatus?`<label>Access status<select name="status"><option value="active" ${me.status==='active'?'selected':''}>Active</option><option value="suspended" ${me.status==='suspended'?'selected':''}>Suspended</option><option value="revoked" ${me.status==='revoked'?'selected':''}>Revoked</option></select></label>`:''}
  </div>
  <label>Fun fact for the public editorial team<textarea name="funFact" maxlength="240">${esc(linked?.funFact||'')}</textarea></label>
  <label class="agree"><input type="checkbox" name="listPublic"  ${listOnTeam?'checked':''}> Also list on the public SEEDS Editorial Team page</label>
  <div class="actions"><button class="pill">${existing?'Save changes':'Authorize Managing Editor'}</button><button type="button" class="under" onclick="pubState.editingEditor=null;render()">Cancel</button></div>
 </form>`;
}

async function saveManagingEditorForm(){
 const f=$('#meForm');if(!f||!f.reportValidity())return;
 const fd=new FormData(f);
 const email=String(fd.get('email')||'').trim().toLowerCase();
 const name=String(fd.get('name')||'').trim();
 const bio=String(fd.get('bio')||'').trim();
 const photoVal=String(f.dataset.uploadedPhoto||fd.get('photo')||'').trim();
 const photo=safeImage(photoVal);
 if(photoVal&&!photo){notify('Enter a valid HTTPS image URL or upload a JPEG/PNG/WebP image.');return}
 const existing=pubState.managingEditors.find(m=>m.email===email);
 const status=String(fd.get('status')||existing?.status||'active');
 let profileId=existing?.profileId||'';
 try{
  if(email===OWNER)return notify('The permanent owner already has access.');
  if(fd.get('listPublic')){
   const funFact=String(fd.get('funFact')||'').trim();
   if(!funFact||!name||name.includes('@'))return notify('Provide a public name and a fun fact, or uncheck the public listing.');
   profileId=profileId||(slug(name)||'editor')+'-'+Date.now().toString(36).slice(-4);
   const existingProf=pubState.contributors.find(p=>p.id===profileId);
   const groups=new Set(existingProf?.groups||[]);groups.add('editorial');
   const pubProf={
    ...(existingProf||{}),
    id:profileId,name,photo,funFact,
    role:existingProf?.role||'Managing Editor',
    bio:bio||existingProf?.bio||'',
    socialLinks:existingProf?.socialLinks||[],
    groups:[...groups],
    groupRoles:{...(existingProf?.groupRoles||{}),editorial:'Managing Editor'},
    displayOrder:existingProf?.displayOrder||pubState.contributors.length+1,
    active:status==='active',
    isPublic:true
   };
   const privProf={...(pubState.contributorPrivates[profileId]||{}),email:pubState.contributorPrivates[profileId]?.email||''};
   await SEEDS_DB.saveContributor(pubProf,privProf);
  }
  if(!fd.get('listPublic')&&existing?.profileId){
   const prev=pubState.contributors.find(p=>p.id===existing.profileId);
   if(prev?.groups?.includes('editorial')){
    await SEEDS_DB.saveContributor({...prev,groups:prev.groups.filter(g=>g!=='editorial')},pubState.contributorPrivates[prev.id]||{});
   }
  }
  await SEEDS_DB.saveManagingEditor({email,name,photo,bio,status,profileId,isNew:!existing});
  pubState.editingEditor=null;
  await loadPublisherData(true);render();
  notify(existing?'Managing Editor updated.':name+' is now authorized as a Managing Editor.');
 }catch(e){notify(errorMsg(e))}
}

async function setManagingEditorStatus(email,nextStatus){
 const me=pubState.managingEditors.find(m=>m.email===email);if(!me)return;
 const label=nextStatus==='active'?'Reinstate access for':'Suspend access for';
 if(!confirm(`${label} ${me.name||email} (${email})?${nextStatus!=='active'?' Previously published work will be preserved. Only the permanent owner can reinstate suspended accounts.':''}`))return;
 try{
  await SEEDS_DB.saveManagingEditor({email,name:me.name||email,photo:me.photo||'',bio:me.bio||'',status:nextStatus,profileId:me.profileId||'',isNew:false});
  await loadPublisherData(true);render();
  notify(`Managing Editor ${nextStatus==='active'?'reinstated':'suspended'}.`);
 }catch(e){notify(errorMsg(e))}
}

async function removeManagingEditorAction(email){
 const me=pubState.managingEditors.find(m=>m.email===email);if(!me)return;
 if(!confirm(`Revoke access for ${me.name||email} (${email})? Their account will remain revoked in Firestore and only the permanent owner can reinstate them. Previously published work is preserved.`))return;
 try{
  await SEEDS_DB.removeManagingEditor(email);
  await loadPublisherData(true);render();
  notify('Managing Editor access revoked.');
 }catch(e){notify(errorMsg(e))}
}

async function saveDefaultEditor(){
 const sel=$('#defaultEditorSel');if(!sel)return;
 const cfg=clone(pubState.config||SEEDS_DEFAULTS.CONFIG);
 cfg.defaultEditorId=sel.value;
 try{await SEEDS_DB.saveConfig(cfg);await loadPublisherData(true);render();notify('Default editor updated.')}catch(e){notify(errorMsg(e))}
}
async function updateEditorialRole(pid,role){
 const p=pubState.contributors.find(x=>x.id===pid);if(!p)return;
 const updated=clone(p);updated.groupRoles={...(updated.groupRoles||{}),editorial:role};
 try{await SEEDS_DB.saveContributor(updated,pubState.contributorPrivates[pid]||{});await loadPublisherData(true);render();notify('Editorial role updated.')}catch(e){notify(errorMsg(e))}
}

async function changeAlertList(input){
 input.disabled=true;
 try{
  await MailAdmin.call('alertList',{email:input.value,include:input.checked});
  await loadMailAdminData();
 }catch(e){input.checked=!input.checked;notify(errorMsg(e))}
 finally{input.disabled=false}
}
function pubSubscribersView(){
 if(!MAIL)return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Subscribers.</h1></div></div><div class="pubCard"><h3>Mailing infrastructure not connected</h3><p>Connect the Google Apps Script Web App URL (<code>CONFIG.newsletter</code>) in <code>public/config.js</code> and add <code>FIREBASE_API_KEY</code> to Script Properties to manage private subscribers here. Subscriber addresses stay strictly inside your private Google Sheet.</p></div>`;
 if(!pubState.mailData){
  if(!pubState.mailLoading)loadMailAdminData();
  return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Subscribers.</h1></div></div><p>${pubState.mailLoading?'Loading private subscriber ledger…':esc(pubState.mailError||'Could not connect to Google Apps Script.')}</p>${pubState.mailError?'<button class="pill" onclick="loadMailAdminData()">Retry</button>':''}`;
 }
 const md=pubState.mailData;
 const q=pubState.subSearch.toLowerCase().trim();
 const rows=(md.readers||[]).filter(r=>{
  if(pubState.subFilter!=='all'&&r.status!==pubState.subFilter)return false;
  if(pubState.subFrom&&r.requested&&r.requested.slice(0,10)<pubState.subFrom)return false;
  if(pubState.subTo&&r.requested&&r.requested.slice(0,10)>pubState.subTo)return false;
  if(q&&!(r.email+' '+(r.name||'')).toLowerCase().includes(q))return false;
  return true;
 });
 const months=Object.entries(md.monthlyGrowth||{}).sort((a,b)=>a[0].localeCompare(b[0]));
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher · Private Sheet</div><h1>Subscribers.</h1></div><div class="actions"><button class="pill outline" onclick="exportSubscribersCsv()">Export CSV</button><button class="pill" onclick="loadMailAdminData()">Refresh</button></div></div>
  <div class="statGrid">
   <div class="statCard"><span class="mono">Total registered</span><strong>${md.counts.total}</strong></div>
   <div class="statCard"><span class="mono">Active subscribers</span><strong>${md.counts.active}</strong></div>
   <div class="statCard"><span class="mono">Pending confirmation</span><strong>${md.counts.pending}</strong></div>
   <div class="statCard"><span class="mono">New this month</span><strong>${md.counts.newThisMonth}</strong></div>
   <div class="statCard"><span class="mono">Unsubscribed</span><strong>${md.counts.stopped}</strong></div>
   <div class="statCard"><span class="mono">Needs review / failed</span><strong>${md.counts.failedDeliveries}</strong></div>
  </div>
  ${months.length?`<div class="pubCard"><h3>Monthly Subscriber Growth</h3><div class="growthBars">${months.map(([m,n])=>`<div class="growthRow"><span class="mono">${esc(m)}</span><div class="barTrack"><div class="barFill" style="width:${Math.min(100,n*8)}%"></div></div><span>${n}</span></div>`).join('')}</div></div>`:''}
  <div class="search filterBar">
   <input type="search" placeholder="Search name or email…" value="${esc(pubState.subSearch)}" oninput="pubState.subSearch=this.value;render()">
   <select onchange="pubState.subFilter=this.value;render()"><option value="all">All statuses</option><option value="active" ${pubState.subFilter==='active'?'selected':''}>Active</option><option value="pending" ${pubState.subFilter==='pending'?'selected':''}>Pending</option><option value="stopped" ${pubState.subFilter==='stopped'?'selected':''}>Unsubscribed</option></select>
   <input type="date" aria-label="From date" value="${esc(pubState.subFrom)}" onchange="pubState.subFrom=this.value;render()">
   <input type="date" aria-label="To date" value="${esc(pubState.subTo)}" onchange="pubState.subTo=this.value;render()">
  </div>
  <p class="mono">Select readers below to build the shared notification list. Membership is checked at delivery. Unsubscribed readers are excluded from all mailings automatically and are never reactivated without fresh opt-in consent.</p>
  <div class="tableWrap"><table class="pubTable"><thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Requested</th><th>Confirmed</th><th>Unsubscribed</th><th>Source</th><th>Controls</th></tr></thead><tbody>
   ${rows.map(r=>`<tr><td>${esc(r.name||'—')}</td><td>${esc(r.email)}</td><td><span class="mono">${esc(r.status)}</span></td><td>${esc((r.requested||'').slice(0,10))}</td><td>${esc((r.confirmed||'').slice(0,10)||'—')}</td><td>${esc((r.stopped||'').slice(0,10)||'—')}</td><td>${esc(r.source||'')}</td><td><div class="actions">${r.status==='active'?`<label><input type="checkbox" value="${esc(r.email)}" ${r.listed?'checked':''} onchange="changeAlertList(this)"> Alert list</label>`:''}${r.status!=='stopped'?`<button class="under" onclick="suppressReaderAction('${esc(r.email)}')">Suppress</button>`:''}<button class="under" onclick="viewReaderDeliveries('${esc(r.email)}')">History</button><button class="under" onclick="deleteReaderAction('${esc(r.email)}')">Delete record</button></div></td></tr>`).join('')||'<tr><td colspan="8">No matching subscribers.</td></tr>'}
  </tbody></table></div>`;
}

async function exportSubscribersCsv(){
 let rows=pubState.mailData?.readers||[];
 if(MAIL){
  try{
   const res=await MailAdmin.call('exportSubscribers');
   if(Array.isArray(res.readers))rows=res.readers;
  }catch{}
 }
 await SEEDS_DB.logActivity('subscribers_export','Subscribers CSV',`Exported ${rows.length} subscriber record(s).`);
 const csv=[['Name','Email','Status','Requested','Confirmed','Stopped','Source'],...rows.map(r=>[r.name||'',r.email,r.status,r.requested||'',r.confirmed||'',r.stopped||'',r.source||''])].map(row=>row.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
 saveFile('SEEDS-subscribers-'+today()+'.csv',csv,'text/csv');
}
async function suppressReaderAction(email){
 if(!confirm(`Manually suppress ${email}? They will not receive future SEEDS mailings without fresh consent.`))return;
 try{await MailAdmin.call('suppress',{email});await loadMailAdminData();notify('Subscriber suppressed.')}catch(e){notify(errorMsg(e))}
}
async function deleteReaderAction(email){
 if(!confirm(`Delete all stored sheet records for ${email} (privacy erasure)?`))return;
 try{await MailAdmin.call('deleteReader',{email});await loadMailAdminData();notify('Subscriber record deleted.')}catch(e){notify(errorMsg(e))}
}
function viewReaderDeliveries(email){
 const hist=(pubState.mailData?.deliveries||[]).filter(d=>d.email===email);
 pop(`<h2>Delivery history: ${esc(email)}</h2>${hist.length?hist.map(h=>`<div class="entry"><div><strong>${esc(h.period)} · ${esc(h.issue)}</strong><small>${esc(h.at)}</small></div><span class="mono">${esc(h.status)}</span></div>`).join(''):'<p>No recorded email deliveries yet.</p>'}`);
}

function buildCampaignEmailHtml(issue,subject,previewText){
 const siteUrl=location.origin;
 const link=siteUrl+'/#/seeds/'+encodeURIComponent(issue.id);
 const blocks=(issue.article?.blocks||readLetter(issue.article?.html||issue.html||'').blocks||[]);
 const bodyHtml=blocks.map(b=>{
  if(b.kind==='hr')return '<hr style="border:0;border-top:1px solid #2f182733;margin:28px 0">';
  if(b.kind==='img'&&safeImage(b.src))return `<figure style="margin:24px 0"><img src="${esc(safeImage(b.src))}" alt="${esc(b.alt||'')}" style="max-width:100%;height:auto"></figure>`;
  const inner=b.runs.map(r=>r.u?`<a style="color:#2f1827" href="${esc(r.u)}">${r.i?'<em>'+esc(r.t)+'</em>':esc(r.t)}</a>`:(r.i?'<em>'+esc(r.t)+'</em>':esc(r.t))).join('');
  return b.kind==='blockquote'?`<blockquote style="border-left:3px solid #ff682e;padding-left:18px;margin:24px 0;font:italic 22px/1.35 Fraunces,Georgia,serif">${inner}</blockquote>`:b.kind==='h2'?`<h2 style="font:italic 26px/1.25 Fraunces,Georgia,serif;margin:28px 0 12px">${inner}</h2>`:`<p style="margin:0 0 16px">${inner}</p>`;
 }).join('');
 const edTbl=issue.editorTable?.enabled&&issue.editorTable?.messageHtml?`<div style="background:#f3e6d0;padding:18px;margin:0 0 28px;border-left:3px solid #2f1827"><div style="font:11px monospace;letter-spacing:1.5px;text-transform:uppercase">From the Editor’s Table — ${esc(issue.editorTable.name)}</div>${issue.editorTable.editorialTitle?`<h3 style="margin:6px 0">${esc(issue.editorTable.editorialTitle)}</h3>`:''}${issue.editorTable.messageHtml}</div>`:'';
 const onRep=issue.onRepeat?.enabled&&issue.onRepeat?.songTitle?`<div style="border-top:1px solid #2f182744;padding-top:18px;margin-top:28px"><div style="font:11px monospace;text-transform:uppercase">On Repeat</div><p><strong>${esc(issue.onRepeat.songTitle)}</strong> — ${esc(issue.onRepeat.artist)}</p>${issue.onRepeat.commentary?`<p>${esc(issue.onRepeat.commentary)}</p>`:''}</div>`:'';
 const vc=issue.verseCarrying?.enabled&&issue.verseCarrying?.text?`<div style="border-top:1px solid #2f182744;padding-top:18px;margin-top:28px"><div style="font:11px monospace;text-transform:uppercase">A Verse I’m Carrying</div><p style="font:20px/1.35 Georgia,serif">“${esc(issue.verseCarrying.text)}”</p><p><strong>${esc(issue.verseCarrying.reference)}</strong> ${esc(issue.verseCarrying.translation||'')}</p></div>`:'';
 return `<div style="background:#fcf3e4;color:#2f1827;border-top:10px solid #ff682e;font:16px/1.7 Inter,Arial,sans-serif;padding:28px 6%">
  <div style="display:none;max-height:0;overflow:hidden">${esc(previewText||'')}</div>
  <div style="font:44px/1 Georgia,serif;letter-spacing:-2px">Seeds<span style="color:#ff682e">*</span></div>
  <div style="font:11px/2 monospace;letter-spacing:2px;margin-bottom:24px">BY REBIRTH WORSHIP · ISSUE #${esc(issue.issueNumber||'')}</div>
  <h1 style="font:italic 34px/1.1 Georgia,serif;margin:0 0 8px">${esc(issue.title)}</h1>
  <p style="margin:0 0 24px">By ${esc(issue.contributor?.name||issue.author)}</p>
  ${edTbl}${bodyHtml}${onRep}${vc}
  <div style="margin-top:32px;padding-top:16px;border-top:1px solid #2f1827;font-size:13px"><a style="color:#2f1827" href="${esc(link)}">Read online</a> · Unsubscribe link appears in delivered mail</div>
 </div>`;
}

function pubCampaignsView(){
 const published=pubState.issues.filter(i=>i.status==='published');
 if(!pubState.selectedCampaignIssue&&published[0])pubState.selectedCampaignIssue=published[0].id;
 const sel=published.find(i=>i.id===pubState.selectedCampaignIssue)||published[0];
 const md=pubState.mailData;
 const eligibleCount=md?.counts?.active??'—';
 const defaultSubject=sel?`SEEDS | Issue #${sel.issueNumber||''} — ${sel.title}`:'';
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher · Email Dispatch</div><h1>Email campaigns.</h1></div></div>
  <div class="pubCard"><strong>Delivery notice &amp; metric transparency:</strong> Website publishing and email delivery operate independently. Gmail / Apps Script records accepted sends and failures, while <em>open rates, link clicks, and automatic bounce tracking are unavailable</em> with the current provider. Daily consumer quota is ~100 recipients/day.</div>
  ${!sel?'<p>Publish at least one SEEDS edition before creating an email campaign.</p>':`<div class="split pubCampGrid">
   <form id="campForm" class="pubCard" onsubmit="event.preventDefault()">
    <h3>Prepare Monthly Campaign</h3>
    <label>Select Published Edition<select name="issueId" onchange="pubState.selectedCampaignIssue=this.value;render()">${published.map(i=>`<option value="${esc(i.id)}" ${i.id===sel.id?'selected':''}>Issue #${i.issueNumber||'—'}: ${esc(i.title)} (${month(i.date)})</option>`).join('')}</select></label>
    <label>Email Subject Line<input id="campSubject" name="subject" required maxlength="150" value="${esc(defaultSubject)}" oninput="refreshEmailPreview()"></label>
    <label>Preview Text (inbox snippet)<input id="campPreview" name="previewText" maxlength="160" value="${esc(sel.summary||'')}" oninput="refreshEmailPreview()"></label>
    <label>Scheduled Send Date<input name="sendDate" type="date" min="${today()}" value="${today()}"></label>
    <p class="mono">Eligible active recipients: <strong>${esc(eligibleCount)}</strong> · Duplicate campaigns for the same month or edition are blocked automatically.</p>
    <div class="actions">
     <button type="button" class="pill outline" onclick="sendCampaignTestAction()" ${MAIL?'':'disabled'}>Send test email</button>
     <button type="button" class="pill" onclick="scheduleCampaignAction()" ${MAIL?'':'disabled'}>Schedule campaign</button>
    </div>
    ${!MAIL?'<p class="mono">Connect Apps Script URL in public/config.js to dispatch test or scheduled campaigns.</p>':''}
   </form>
   <div class="pubCard">
    <div class="toolbar"><h3>Email Preview</h3><div class="actions"><button type="button" class="under" onclick="pubState.emailPreviewMode='desktop';render()">Desktop</button><button type="button" class="under" onclick="pubState.emailPreviewMode='mobile';render()">Mobile (375px)</button></div></div>
    <div id="emailPreviewFrame" class="emailPreviewFrame ${pubState.emailPreviewMode}">${buildCampaignEmailHtml(sel,defaultSubject,sel.summary)}</div>
   </div>
  </div>`}
  ${md?`<div class="pubCard"><h3>Scheduled &amp; Previous Campaigns</h3>
   ${(md.campaigns||[]).map(c=>`<div class="entry"><div><strong>${esc(c.period)} · Issue: ${esc(c.issue)}</strong><small>Send date: ${esc(c.mailDate)} · Status: <strong>${esc(c.status)}</strong></small></div><div class="actions">${c.status==='open'?`<button class="under" onclick="campaignOp('campaignPause','${esc(c.period)}')">Pause</button><button class="under" onclick="campaignOp('campaignCancel','${esc(c.period)}')">Cancel</button>`:''}${c.status==='paused'?`<button class="under" onclick="campaignOp('campaignResume','${esc(c.period)}')">Resume</button>`:''}</div></div>`).join('')||'<p>No campaigns created yet.</p>'}
  </div>
  <div class="pubCard"><h3>Recent Delivery Attempts</h3>
   ${(md.deliveries||[]).slice(0,25).map(d=>`<div class="entry"><div><strong>${esc(d.email)}</strong><small>${esc(d.period)} · ${esc(d.issue)} · ${esc(d.at)}</small></div><span class="mono">${esc(d.status)}</span></div>`).join('')||'<p>No delivery attempts recorded yet.</p>'}
  </div>`:''}`;
}

function refreshEmailPreview(){
 const f=$('#campForm'),el=$('#emailPreviewFrame');if(!f||!el)return;
 const issue=pubState.issues.find(i=>i.id===pubState.selectedCampaignIssue);if(!issue)return;
 el.innerHTML=buildCampaignEmailHtml(issue,f.subject.value,f.previewText.value);
}
async function sendCampaignTestAction(){
 const f=$('#campForm');if(!f)return;
 const to=prompt('Enter recipient email address for this test proof:',DB.email()||OWNER);
 if(!to)return;
 try{
  await MailAdmin.call('sendTest',{issueId:f.issueId.value,subject:f.subject.value,previewText:f.previewText.value,to});
  notify('Test email sent to '+to+'.');
 }catch(e){notify(errorMsg(e))}
}
async function scheduleCampaignAction(){
 const f=$('#campForm');if(!f||!f.reportValidity())return;
 const sendDate=f.sendDate.value;
 if(!confirm(`Schedule campaign for ${f.issueId.value} on ${sendDate}? Requires Apps Script DELIVERY=ON to begin sending.`))return;
 try{
  await MailAdmin.call('campaignCreate',{issueId:f.issueId.value,sendDate,subject:f.subject.value,previewText:f.previewText.value});
  await loadMailAdminData();render();notify('Campaign scheduled.');
 }catch(e){notify(errorMsg(e))}
}
async function campaignOp(op,period){
 try{await MailAdmin.call(op,{period});await loadMailAdminData();render();notify('Campaign updated.')}catch(e){notify(errorMsg(e))}
}

function pubAnalyticsView(){
 const published=pubState.issues.filter(i=>i.status==='published');
 const totalViews=published.reduce((s,i)=>s+(pubState.analytics[i.id]||0),0);
 const totalWords=published.reduce((s,i)=>s+countWordsFromHtml(i.article?.html||i.html||''),0);
 const md=pubState.mailData;
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Analytics.</h1></div></div>
  <div class="statGrid">
   <div class="statCard"><span class="mono">Published posts</span><strong>${published.length}</strong></div>
   <div class="statCard"><span class="mono">Recorded web views</span><strong>${totalViews}</strong></div>
   <div class="statCard"><span class="mono">Total published words</span><strong>${totalWords.toLocaleString()}</strong></div>
   <div class="statCard"><span class="mono">Email opens / clicks / bounces</span><strong>Unavailable</strong></div>
  </div>
  <div class="pubCard"><h3>Honest Metric Disclosure</h3><p>Web reading views reflect non-personal aggregate counters stored in Firebase Firestore (<code>seeds_analytics</code>). Email open tracking pixels, click-tracking redirects, and automated bounce reports are unavailable because SEEDS uses direct Google Apps Script sending with zero tracking pixels.</p></div>
  <h3>Edition Views</h3>
  ${published.map(i=>`<div class="entry"><div><strong>Issue #${i.issueNumber||'—'}: ${esc(i.title)}</strong><small>${month(i.date)} · ${countWordsFromHtml(i.article?.html||i.html||'')} words</small></div><span class="mono">${pubState.analytics[i.id]||0} views</span></div>`).join('')||'<p>No published editions yet.</p>'}
  ${md?`<h3>Subscriber Delivery Summary</h3><p>Sent deliveries: <strong>${(md.deliveries||[]).filter(d=>d.status==='sent').length}</strong> · Review/Failed attempts: <strong>${(md.deliveries||[]).filter(d=>d.status!=='sent').length}</strong></p>`:''}`;
}

function pubSettingsView(){
 const cfg=pubState.config||clone(SEEDS_DEFAULTS.CONFIG);
 return `<form id="pubSettingsForm" onsubmit="event.preventDefault();savePubSettingsForm()">
  <div class="pubHead"><div><div class="mono">SEEDS Publisher</div><h1>Publication settings.</h1></div><button class="pill">Save publication settings</button></div>
  <div class="fields">
   <label>Default Masthead<select name="masthead"><option ${cfg.masthead==='Varsity'?'selected':''}>Varsity</option><option ${cfg.masthead==='Old English'?'selected':''}>Old English</option></select></label>
   <label>Next Issue Number<input name="nextIssueNumber" type="number" min="1" value="${esc(cfg.nextIssueNumber||1)}"></label>
   <label>Heading: Editor’s Table<input name="h_editorTable" value="${esc(cfg.headings?.editorTable||"From the Editor’s Table")}"></label>
   <label>Heading: On Repeat<input name="h_onRepeat" value="${esc(cfg.headings?.onRepeat||'On Repeat')}"></label>
   <label>Heading: A Verse I’m Carrying<input name="h_verseCarrying" value="${esc(cfg.headings?.verseCarrying||"A Verse I’m Carrying")}"></label>
   <label>Heading: About the Contributor<input name="h_contributor" value="${esc(cfg.headings?.contributor||'About the contributor')}"></label>
   <label>Heading: Editorial Credits<input name="h_credits" value="${esc(cfg.headings?.credits||'Editorial credits')}"></label>
   <label>Heading: Archive<input name="h_archive" value="${esc(cfg.headings?.archive||'Previous editions')}"></label>
   <label>Contributor Prompt (Main Article)<textarea name="p_article">${esc(cfg.prompts?.article||SEEDS_DEFAULTS.CONFIG.prompts.article)}</textarea></label>
   <label>Prompt: On Repeat<textarea name="p_onRepeat">${esc(cfg.prompts?.onRepeat||SEEDS_DEFAULTS.CONFIG.prompts.onRepeat)}</textarea></label>
   <label>Prompt: A Verse I’m Carrying<textarea name="p_verseCarrying">${esc(cfg.prompts?.verseCarrying||SEEDS_DEFAULTS.CONFIG.prompts.verseCarrying)}</textarea></label>
   <label>Custom Recurring Sections (one title per line)<textarea name="customSections">${esc((cfg.customSections||[]).map(c=>c.title).join('\n'))}</textarea></label>
  </div>
 </form>
 <div class="pubCard"><h3>SEEDS Publisher Backup &amp; Restore</h3><p>Export all editions, drafts, settings and leadership profiles as JSON, or restore a previous SEEDS JSON backup.</p><div class="actions"><button class="pill outline" onclick="exportPubBackup()">Export SEEDS JSON Backup</button><label class="pill outline fileBtn">Import / Restore JSON Backup<input type="file" hidden accept=".json,application/json" onchange="importPubBackupFile(this)"></label></div></div>`;
}
async function savePubSettingsForm(){
 const fd=new FormData($('#pubSettingsForm'));
 const cfg=clone(pubState.config||SEEDS_DEFAULTS.CONFIG);
 cfg.masthead=String(fd.get('masthead')||'Varsity');
 cfg.nextIssueNumber=Math.max(1,Number(fd.get('nextIssueNumber')||1));
 cfg.headings={
  editorTable:String(fd.get('h_editorTable')||"From the Editor’s Table").trim(),
  onRepeat:String(fd.get('h_onRepeat')||'On Repeat').trim(),
  verseCarrying:String(fd.get('h_verseCarrying')||"A Verse I’m Carrying").trim(),
  contributor:String(fd.get('h_contributor')||'About the contributor').trim(),
  credits:String(fd.get('h_credits')||'Editorial credits').trim(),
  archive:String(fd.get('h_archive')||'Previous editions').trim()
 };
 cfg.prompts={
  article:String(fd.get('p_article')||'').trim(),
  onRepeat:String(fd.get('p_onRepeat')||'').trim(),
  verseCarrying:String(fd.get('p_verseCarrying')||'').trim()
 };
 cfg.customSections=String(fd.get('customSections')||'').split('\n').map(t=>t.trim()).filter(Boolean).map(title=>({id:slug(title)||'sec-'+Date.now(),title}));
 try{await SEEDS_DB.saveConfig(cfg);await loadPublisherData(true);render();notify('Publication settings saved.')}catch(e){notify(errorMsg(e))}
}
function exportPubBackup(){
 const payload={exportedAt:new Date().toISOString(),config:pubState.config,issues:pubState.issues,drafts:pubState.drafts,contributors:pubState.contributors};
 if(DB.isOwner()){payload.groups=pubState.groups;payload.profiles=pubState.profiles}
 saveFile('SEEDS-Publisher-'+today()+'.json',JSON.stringify(payload,null,2),'application/json');
}
async function importPubBackupFile(el){
 const file=el.files?.[0];if(!file)return;
 try{
  if(file.size>2500000)throw Error('Backup file exceeds 2.5 MB limit.');
  const json=JSON.parse(await file.text());
  const iCount=Array.isArray(json.issues)?json.issues.length:0;
  const dCount=Array.isArray(json.drafts)?json.drafts.length:0;
  if(!confirm(`Restore SEEDS backup? Found ${iCount} edition(s), ${dCount} draft(s)${json.config?', and publication settings':''}. Existing items with matching IDs will be updated.`))return;
  const res=await SEEDS_DB.restoreBackup(json);
  await loadPublisherData(true);render();
  notify(`Restored ${res.issues} edition(s) and ${res.drafts} draft(s).`);
 }catch(e){notify(errorMsg(e))}finally{el.value=''}
}

function pubActivityLogView(){
 const fsEntries=(pubState.auditLog||[]).map(x=>({
  source:'SEEDS',
  at:x.atIso||'',
  actorName:x.actorName||x.actorEmail||'Unknown',
  actorEmail:x.actorEmail||'',
  actorRole:x.actorRole||'managing_editor',
  action:x.action||'',
  target:x.target||'',
  details:x.details||''
 }));
 const mailEntries=(pubState.mailData?.audit||[]).map(x=>({
  source:'Mailing Sheet',
  at:x.at||'',
  actorName:x.actorName||x.actorEmail||'Unknown',
  actorEmail:x.actorEmail||'',
  actorRole:x.actorRole||'managing_editor',
  action:x.action||'',
  target:x.target||'',
  details:x.details||''
 }));
 const q=(pubState.auditFilter||'').trim().toLowerCase();
 const all=[...fsEntries,...mailEntries]
  .filter(e=>!q||[e.source,e.actorName,e.actorEmail,e.actorRole,e.action,e.target,e.details].join(' ').toLowerCase().includes(q))
  .sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
 return `<div class="pubHead"><div><div class="mono">SEEDS Publisher · Accountability</div><h1>Activity log.</h1></div><button class="pill outline" onclick="loadPublisherData(true);if(MAIL)loadMailAdminData()">Refresh</button></div>
  <p class="mono">Immutable administrative audit trail recording SEEDS editorial, access, settings, backup, subscriber and campaign actions.</p>
  <div class="search auditFilterBar">
   <input type="search" placeholder="Filter by actor, action, or target…" value="${esc(pubState.auditFilter||'')}" oninput="pubState.auditFilter=this.value;render()">
   <span class="mono">${all.length} event${all.length===1?'':'s'}</span>
  </div>
  <div class="tableWrap"><table class="pubTable auditTable"><thead><tr><th>When</th><th>Actor</th><th>Role</th><th>Source</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>
   ${all.map(e=>`<tr><td class="mono">${esc(e.at?new Date(e.at).toLocaleString():'—')}</td><td><strong>${esc(e.actorName)}</strong><br><small>${esc(e.actorEmail)}</small></td><td><span class="statusPill ${e.actorRole==='owner'?'owner':'active'}">${e.actorRole==='owner'?'Owner':'Managing Editor'}</span></td><td class="mono">${esc(e.source)}</td><td class="mono">${esc(e.action)}</td><td>${esc(e.target)}</td><td>${esc(e.details)}</td></tr>`).join('')||'<tr><td colspan="7">No recorded administrative activity yet.</td></tr>'}
  </tbody></table></div>`;
}

// =========================================================================
// Distraction-Free Contributor Writing Portal (#/seeds/submit & /:token)
// =========================================================================
function defaultPortalDraft(){
 try{const saved=localStorage.getItem('rw-contributor-draft');if(saved)return JSON.parse(saved)}catch{}
 return {
  title:'',subtitle:'',author:'',photo:'',bio:'',reference:'',summary:'',tone:'Orange',date:today(),
  html:'<p></p>',referencesHtml:'',contact:'',socialLinks:'',
  onRepeat:{enabled:false,songTitle:'',artist:'',cover:'',spotify:'',apple:'',youtube:'',other:'',commentary:''},
  verseCarrying:{enabled:false,reference:'',translation:'',text:'',commentary:''}
 };
}

function pushPortalUndo(){
 const ed=$('#portalRichEditor');if(!ed)return;
 const html=ed.innerHTML;
 if(pubState.portalUndo[pubState.portalUndo.length-1]!==html){
  pubState.portalUndo.push(html);if(pubState.portalUndo.length>50)pubState.portalUndo.shift();
  pubState.portalRedo=[];
 }
}

function portalInputChange(){
 try{
  const data=collectPortalForm();
  localStorage.setItem('rw-contributor-draft',JSON.stringify(data));
  const w=countWordsFromHtml(data.html);
  if($('#portalWordCount'))$('#portalWordCount').textContent=`${w} words · ~${Math.max(1,Math.round(w/205))} min read · Auto-saved`;
 }catch{}
}

function collectPortalForm(){
 const f=$('#portalForm');if(!f)return pubState.portalDraft||defaultPortalDraft();
 const fd=new FormData(f);
 const edHtml=$('#portalRichEditor')?.innerHTML||'<p></p>';
 const photoVal=String(f.dataset.uploadedPhoto||fd.get('photo')||'').trim();
 return {
  title:String(fd.get('title')||'').trim(),
  subtitle:String(fd.get('subtitle')||'').trim(),
  author:String(fd.get('author')||'').trim(),
  photo:safeImage(photoVal),
  bio:String(fd.get('bio')||'').trim(),
  reference:String(fd.get('reference')||'').trim(),
  summary:String(fd.get('summary')||'').trim(),
  tone:tone(String(fd.get('tone')||'Orange')),
  date:today(),
  html:letterMarkup(edHtml),
  referencesHtml:sanitizeInlineHtml(fd.get('referencesHtml')),
  contact:String(fd.get('contact')||'').trim(),
  socialLinks:String(fd.get('socialLinks')||'').trim(),
  onRepeat:{
   enabled:Boolean(fd.get('orEnabled')),
   songTitle:String(fd.get('orSongTitle')||'').trim(),
   artist:String(fd.get('orArtist')||'').trim(),
   cover:safeImage(fd.get('orCover')),
   spotify:https(fd.get('orSpotify')),
   apple:https(fd.get('orApple')),
   youtube:https(fd.get('orYoutube')),
   other:https(fd.get('orOther')),
   commentary:String(fd.get('orCommentary')||'').trim()
  },
  verseCarrying:{
   enabled:Boolean(fd.get('vcEnabled')),
   reference:String(fd.get('vcRef')||'').trim(),
   translation:String(fd.get('vcTrans')||'').trim(),
   text:String(fd.get('vcText')||'').trim(),
   commentary:String(fd.get('vcCommentary')||'').trim()
  }
 };
}

function submitPortalPage(token=''){
 if(token&&(!pubState.portalChecked||pubState.portalToken!==token)){
  pubState.portalToken=token;pubState.portalChecked=true;pubState.portalInvite=null;
  SEEDS_DB.getInvite(token).then(inv=>{pubState.portalInvite=inv;if(isSubmitPortal())render()});
 }
 const d=pubState.portalDraft||defaultPortalDraft();
 pubState.portalDraft=d;
 const prompts=seedsConfig?.prompts||SEEDS_DEFAULTS.CONFIG.prompts;
 const inv=pubState.portalInvite;
 const invActive=Boolean(token&&inv&&inv.status==='active'&&(!inv.expiresAt||inv.expiresAt>=today()));
 if(pubState.portalSubmitted){
  return `<section class="pad Plum portalShell"><div class="portalWrap">${mast()}<h1>Thank you for sharing with SEEDS.</h1><p class="lead">Your writing has been delivered safely to the Rebirth Worship editorial team. You do not need to send anything else unless you wish to keep a personal HTML copy.</p><div class="actions"><button class="pill" onclick="downloadPortalHtml()">Download HTML Copy</button><a class="pill outline" href="#/seeds">Read SEEDS</a></div></div></section>`;
 }
 return `<section class="portalShell Milk">
  <div class="portalHead Plum">
   <div class="portalWrap">
    <a href="#/seeds">${mast()}</a>
    <div class="mono">Contributor Writing Portal · No password required</div>
    <h1>Share your voice with SEEDS.</h1>
    ${invActive?`<div class="portalInviteBanner">Invited contributor desk: <strong>${esc(inv.label)}</strong>${inv.promptNote?`<p>${esc(inv.promptNote)}</p>`:''}</div>`:token?`<p class="mono">Invitation link inactive or expired. You can still write, preview and download your HTML file below.</p>`:''}
   </div>
  </div>
  <form id="portalForm" class="portalWrap portalForm" oninput="portalInputChange()" onsubmit="event.preventDefault()">
   <div class="portalPrompt">
    <h2>What would you like to share with us?</h2>
    <p>SEEDS is an invitation to write about something you believe is worth sharing. It could be a teaching, a theological exploration, a personal experience, a testimony, a question you have been wrestling with or something you believe the Lord has placed on your heart.</p>
    <p>There is no prescribed theme or expected conclusion. You are welcome to teach, encourage, challenge, reflect or simply share something you have come to understand.</p>
    <p>Write in your own voice. Take the time and space you need to communicate it well.</p>
   </div>

   <div class="fields">
    <label>Article title<input name="title" required maxlength="160" value="${esc(d.title)}" placeholder="Title of your writing"></label>
    <label>Subtitle (optional)<input name="subtitle" maxlength="200" value="${esc(d.subtitle)}"></label>
    <label>Author’s full name<input name="author" required maxlength="120" value="${esc(d.author)}"></label>
    <label>Primary Scripture reference (optional)<input name="reference" maxlength="100" value="${esc(d.reference)}"></label>
    <label>Brief summary for readers (1–2 sentences)<textarea name="summary" maxlength="380" required>${esc(d.summary)}</textarea></label>
   </div>

   <div class="pubCard">
    <h3>About You</h3>
    <div class="portraitEditRow">
     <div id="portalPhotoPreview" class="portraitBox">${portraitImg({name:d.author,photo:d.photo})}</div>
     <div>
      <label>Author photograph (JPEG, PNG or WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="openPortraitCropper(this,'portalPhotoPreview','portalPhotoUrl')"></label>
      <label>Or author photograph HTTPS link<input id="portalPhotoUrl" name="photo" type="url" value="${esc(d.photo)}"></label>
      <button type="button" class="under" onclick="clearPortraitField('portalPhotoPreview','portalPhotoUrl')">Remove photo</button>
     </div>
    </div>
    <div class="fields">
     <label>Short biography<textarea name="bio" maxlength="1500" placeholder="A few lines about who you are and your fellowship or walk of faith.">${esc(d.bio)}</textarea></label>
     <label>Optional contact details (kept for editors unless requested)<input name="contact" maxlength="160" value="${esc(d.contact)}"></label>
     <label>Social media links (optional, one per line: Label | https://...)<textarea name="socialLinks" maxlength="800">${esc(d.socialLinks)}</textarea></label>
    </div>
   </div>

   <div class="richWrap portalMainWrite">
    <div class="toolbar"><strong>Main Article</strong><span id="portalWordCount" class="mono">${countWordsFromHtml(d.html)} words · Auto-saved</span></div>
    ${richToolbar('portalRichEditor')}
    <div id="portalRichEditor" class="richSurface portalSurface" contenteditable="true" oninput="portalInputChange()">${d.html||'<p></p>'}</div>
    <label>Optional references and footnotes<textarea name="referencesHtml" maxlength="6000">${esc(d.referencesHtml)}</textarea></label>
   </div>

   <div class="pubCard">
    <div class="toolbar"><h3>On Repeat (Optional)</h3><label class="agree"><input type="checkbox" name="orEnabled" ${d.onRepeat?.enabled?'checked':''}> Add On Repeat</label></div>
    <p class="pubPromptNote">${esc(prompts.onRepeat)}</p>
    <div class="fields">
     <label>Song title<input name="orSongTitle" maxlength="140" value="${esc(d.onRepeat?.songTitle||'')}"></label>
     <label>Artist<input name="orArtist" maxlength="140" value="${esc(d.onRepeat?.artist||'')}"></label>
     <label>Cover artwork URL (HTTPS)<input name="orCover" type="url" value="${esc(d.onRepeat?.cover||'')}"></label>
     <label>Spotify link<input name="orSpotify" type="url" value="${esc(d.onRepeat?.spotify||'')}"></label>
     <label>Apple Music link<input name="orApple" type="url" value="${esc(d.onRepeat?.apple||'')}"></label>
     <label>YouTube link<input name="orYoutube" type="url" value="${esc(d.onRepeat?.youtube||'')}"></label>
     <label>Other streaming link<input name="orOther" type="url" value="${esc(d.onRepeat?.other||'')}"></label>
     <label>Short personal commentary<textarea name="orCommentary" maxlength="3000">${esc(d.onRepeat?.commentary||'')}</textarea></label>
    </div>
   </div>

   <div class="pubCard">
    <div class="toolbar"><h3>A Verse I’m Carrying (Optional)</h3><label class="agree"><input type="checkbox" name="vcEnabled" ${d.verseCarrying?.enabled?'checked':''}> Add A Verse I’m Carrying</label></div>
    <p class="pubPromptNote">${esc(prompts.verseCarrying)}</p>
    <div class="fields">
     <label>Scripture reference<input name="vcRef" maxlength="100" value="${esc(d.verseCarrying?.reference||'')}"></label>
     <label>Bible translation<input name="vcTrans" maxlength="40" value="${esc(d.verseCarrying?.translation||'')}"></label>
     <label>Scripture text<textarea name="vcText" maxlength="2000">${esc(d.verseCarrying?.text||'')}</textarea></label>
     <label>Optional commentary<textarea name="vcCommentary" maxlength="3000">${esc(d.verseCarrying?.commentary||'')}</textarea></label>
    </div>
   </div>

   <div class="actions portalSubmitBar">
    <button type="button" class="pill outline" onclick="previewPortalDraft()">Publication preview</button>
    <button type="button" class="pill outline" onclick="downloadPortalHtml()">Download HTML</button>
    ${invActive?`<button type="button" class="pill" onclick="submitPortalToSeeds()">Submit directly to SEEDS</button>`:''}
   </div>
   <p class="mono">Drafts save automatically in your browser while you write.${invActive?' Submit directly sends your draft straight to SEEDS Publisher.':''}</p>
  </form>
 </section>`;
}

function previewPortalDraft(){
 try{
  const d=collectPortalForm();
  const socialLinks=String(d.socialLinks||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
   const parts=l.split('|');const url=parts.length>1?https(parts.slice(1).join('|').trim()):https(parts[0]);
   return url?{label:(parts.length>1?parts[0].trim():'Profile').slice(0,40),url}:null;
  }).filter(Boolean);
  pop(read(hydrateEdition({...d,contributor:{name:d.author||'Contributor',bio:d.bio,photo:d.photo,contact:d.contact,socialLinks}}),true));
 }catch(e){notify(errorMsg(e))}
}

function downloadPortalHtml(){
 try{
  const d=collectPortalForm();
  if(!d.title)throw Error('Add a title before downloading.');
  saveFile((slug(d.title)||'SEEDS-submission')+'.html',letterFile({
   ...d,
   'onrepeat-title':d.onRepeat?.songTitle,'onrepeat-artist':d.onRepeat?.artist,
   'onrepeat-spotify':d.onRepeat?.spotify,'onrepeat-apple':d.onRepeat?.apple,
   'onrepeat-youtube':d.onRepeat?.youtube,'onrepeat-other':d.onRepeat?.other,
   'onrepeat-note':d.onRepeat?.commentary,
   'verse-ref':d.verseCarrying?.reference,'verse-trans':d.verseCarrying?.translation,
   'verse-text':d.verseCarrying?.text,'verse-note':d.verseCarrying?.commentary
  }));
 }catch(e){notify(errorMsg(e))}
}

async function submitPortalToSeeds(){
 const f=$('#portalForm');if(!f||!f.reportValidity())return;
 try{
  const d=collectPortalForm();
  if(!readLetter(d.html).blocks.length)throw Error('Please write your main article before submitting.');
  const socialLinks=String(d.socialLinks||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
   const parts=l.split('|');const url=parts.length>1?https(parts.slice(1).join('|').trim()):https(parts[0]);
   return url?{label:(parts.length>1?parts[0].trim():'Profile').slice(0,40),url}:null;
  }).filter(Boolean);
  await SEEDS_DB.submitContribution(pubState.portalToken,{...d,socialLinks});
  localStorage.removeItem('rw-contributor-draft');
  pubState.portalSubmitted=true;
  render();notify('Submitted directly to SEEDS!');
 }catch(e){notify(errorMsg(e))}
}

async function copyText(t){try{await navigator.clipboard.writeText(t);notify('Link copied.')}catch{prompt('Copy this link:',t)}}
