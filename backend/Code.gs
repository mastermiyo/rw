// SEEDS by Rebirth Worship. Standalone Apps Script, running as the Rebirth account.
// Project Settings > Script Properties. See guides/02-Email.md. No private values belong in public/.
const ZONE='America/Regina';
const ACCOUNT='rebirth.worshippers@gmail.com';
const props_=()=>PropertiesService.getScriptProperties();
function config_(){
 const p=props_().getProperties();
 if(!/^[a-z][a-z0-9-]{4,40}$/.test(p.PROJECT_ID||'')||!/^https:\/\/[a-z0-9.-]+$/i.test(p.SITE_URL||'')||!p.SHEET_ID||!p.CONTACT_LINE)throw Error('Set PROJECT_ID, SHEET_ID, SITE_URL and CONTACT_LINE first.');
 return p;
}
function init_(){
 const ss=SpreadsheetApp.openById(config_().SHEET_ID);
 const headers={
  Readers:['Email','Status','Token','Requested','Confirmed','Stopped','Source','Name','Alert list'],
  Deliveries:['Period','Issue','Email','Status','At'],
  Campaigns:['Period','Issue','Audience cutoff','Status','Mail date','Subject','Preview text'],
  Audit:['At','Actor Email','Actor Role','Action','Target','Details']
 };
 for(const name in headers){
  const sh=ss.getSheetByName(name)||ss.insertSheet(name);
  if(name==='Readers'&&sh.getLastRow()&&!sh.getRange(1,9).getValue())sh.getRange(1,9).setValue('Alert list');
  if(!sh.getLastRow()){sh.appendRow(headers[name]);sh.setFrozenRows(1)}
 }
}
function ensureAuditSheet_(){
 const ss=SpreadsheetApp.openById(config_().SHEET_ID);
 const sh=ss.getSheetByName('Audit')||ss.insertSheet('Audit');
 if(!sh.getLastRow()){sh.appendRow(['At','Actor Email','Actor Role','Action','Target','Details']);sh.setFrozenRows(1)}
 return sh;
}
function logAudit_(actor,action,target,details){
 try{
  const sh=ensureAuditSheet_();
  sh.appendRow([new Date(),String(actor?.email||''),String(actor?.role||''),String(action||''),String(target||'').slice(0,200),String(details||'').slice(0,500)]);
 }catch(err){console.error('Audit log write failed.',err)}
}
function install_(){
 init_();
 releasePosts_(true);
 for(const t of ScriptApp.getProjectTriggers())if(['sendBatch_','releasePosts_'].includes(t.getHandlerFunction()))ScriptApp.deleteTrigger(t);
 ScriptApp.newTrigger('releasePosts_').timeBased().everyMinutes(5).create();
 ScriptApp.newTrigger('sendBatch_').timeBased().everyDays(1).atHour(9).inTimezone(ZONE).create()
}
function table_(name){const t=SpreadsheetApp.openById(config_().SHEET_ID).getSheetByName(name);if(!t)throw Error('Run init_ first.');return t}
function rows_(s){return s.getDataRange().getValues().slice(1)}
function lock_(fn){
 const l=LockService.getScriptLock();l.waitLock(12000);
 try{return fn()}finally{try{SpreadsheetApp.flush()}finally{l.releaseLock()}}
}
function html_(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
function token_(){return Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'')}
function day_(date){return Utilities.formatDate(date,ZONE,'yyyy-MM-dd')}
function iso_(v){return v instanceof Date?v.toISOString():String(v||'')}
function url_(){
 const u=config_().EXEC_URL;
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(u||''))throw Error('Set EXEC_URL to the current web app URL.');
 return u
}
function jsonOut_(obj){
 return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function receipt_(text,controls){
 const page='<html><head><base target="_top"><meta name="referrer" content="no-referrer"></head><body style="margin:0;background:#fcf3e4;color:#2f1827;font:18px/1.55 sans-serif;border-top:12px solid #ff682e"><main style="max-width:560px;margin:auto;padding:9vw 6vw"><div style="font:italic 64px serif;letter-spacing:-3px">Seeds</div><div style="font:13px monospace;letter-spacing:3px">BY REBIRTH WORSHIP</div><p>'+html_(text)+'</p>'+(controls||'')+'</main></body></html>';
 return HtmlService.createHtmlOutput(page).setTitle('SEEDS by Rebirth Worship').addMetaTag('viewport','width=device-width, initial-scale=1')
}
function doGet(e){
 const q=e.parameter||{};
 if(!['confirm','unsubscribe'].includes(q.action)||!/^[a-f0-9]{64}$/.test(q.token||''))return receipt_('Open the link in your SEEDS email.');
 const confirm=q.action==='confirm';
 return receipt_(confirm?'Would you like to receive our monthly letter?':'Would you like to stop receiving SEEDS?', '<form method="post" target="_top" action="'+html_(url_())+'"><input name="action" type="hidden" value="'+q.action+'"><input name="token" type="hidden" value="'+q.token+'"><button style="border:0;background:#2f1827;border-radius:30px;color:#fcf3e4;padding:14px 24px;font-size:17px">'+(confirm?'Confirm subscription':'Unsubscribe')+'</button></form>')
}
function doPost(e){
 try{
  if(!e||!e.postData)return receipt_('Invalid request.');
  const raw=String(e.postData.contents||'').trim();
  if(raw.startsWith('{')){
   if(raw.length>24000)return jsonOut_({ok:false,error:'Request too large.'});
   const req=JSON.parse(raw);
   if(req.action==='unsubscribe'&&typeof req.token==='string'&&/^[a-f0-9]{64}$/.test(req.token)){
    const message=lock_(()=>change_(req));
    return jsonOut_({ok:message==='You have unsubscribed from SEEDS.',message});
   }
   if(req.action==='admin')return jsonOut_(handleAdmin_(req));
   return jsonOut_({ok:false,error:'Unsupported request.'});
  }
  if(e.postData.length>2400)return receipt_('Invalid request.');
  const q=e.parameter||{};
  if(q.action==='subscribe'){
   const result=lock_(()=>signup_(q));
   return q.format==='json'?jsonOut_(result):receipt_(result.message);
  }
  if(['confirm','unsubscribe'].includes(q.action)&&/^[a-f0-9]{64}$/.test(q.token||''))return receipt_(lock_(()=>change_(q)));
  return receipt_('Please use the link from your email.')
 }catch(err){
  const isJson=String(e?.postData?.contents||'').trim().startsWith('{');
  console.error('SEEDS request failed.',err);
  if(isJson)return jsonOut_({ok:false,error:err?.message||'Admin request failed.'});
  return receipt_('We could not complete your request. Please try again later or contact '+ACCOUNT+'.');
 }
}
function verifySeedsAdmin_(idToken){
 const key=props_().getProperty('FIREBASE_API_KEY');
 if(!key)throw Error('Set FIREBASE_API_KEY in Apps Script Project Properties to verify administrator sessions.');
 const tok=String(idToken||'');
 if(!tok)throw Error('Missing authentication token.');
 const res=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(key),{
  method:'post',contentType:'application/json',
  payload:JSON.stringify({idToken:tok}),muteHttpExceptions:true
 });
 if(res.getResponseCode()!==200)throw Error('Invalid or expired authentication token.');
 const data=JSON.parse(res.getContentText());
 const u=data.users&&data.users[0];
 const hasGoogle=(u?.providerUserInfo||[]).some(p=>p.providerId==='google.com');
 const email=String(u?.email||'').trim().toLowerCase();
 if(!u||!u.emailVerified||!hasGoogle||!email)throw Error('Sorry, not authorised.');
 if(email===ACCOUNT)return {email,role:'owner',name:String(u.displayName||'Rebirth Worship (Owner)')};
 const p=config_(),dbId=p.DATABASE_ID||'(default)';
 const adminUrl='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(p.PROJECT_ID)+'/databases/'+encodeURIComponent(dbId)+'/documents/seeds_admins/'+encodeURIComponent(email);
 const admRes=UrlFetchApp.fetch(adminUrl,{
  method:'get',
  headers:{Authorization:'Bearer '+tok},
  muteHttpExceptions:true
 });
 const code=admRes.getResponseCode();
 if(code!==200)throw Error('Sorry, not authorised. Only the owner or an active Managing Editor registered in Firestore can access mailing administration.');
 const admDoc=JSON.parse(admRes.getContentText());
 const f=admDoc.fields||{};
 if(f.status?.stringValue!=='active'||f.role?.stringValue!=='managing_editor'){
  throw Error('Your Managing Editor access is no longer active.');
 }
 return {email,role:'managing_editor',name:String(f.name?.stringValue||u.displayName||email)};
}
function verifyOwner_(idToken){
 const actor=verifySeedsAdmin_(idToken);
 if(actor.role!=='owner')throw Error('Permanent owner privileges required.');
 return actor;
}
function handleAdmin_(req){
 const actor=verifySeedsAdmin_(req.idToken);
 const op=req.op;
 if(op==='alertList')return lock_(()=>{
  const sh=table_('Readers'),i=rows_(sh).findIndex(r=>r[0]===req.email&&r[1]==='active');
  if(i<0)throw Error('Select an active subscriber.');
  sh.getRange(i+2,9).setValue(req.include===true);
  logAudit_(actor,'alert_list','Readers',req.include?'Added reader':'Removed reader');
  return {ok:true};
 });
 if(op==='summary')return adminSummary_(actor);
 if(op==='exportSubscribers'){
  return lock_(()=>{
   const out=adminSummary_(actor);
   logAudit_(actor,'export_subscribers','Readers','Exported '+out.readers.length+' subscriber records.');
   return {ok:true,readers:out.readers};
  });
 }
 if(op==='suppress')return lock_(()=>adminSuppress_(req.email,actor));
 if(op==='deleteReader')return lock_(()=>adminDeleteReader_(req.email,actor));
 if(op==='sendTest')return adminSendTest_(req,actor);
 if(op==='campaignCreate')return lock_(()=>adminCampaignCreate_(req,actor));
 if(op==='campaignPause')return lock_(()=>adminCampaignStatus_(req.period,'paused',actor));
 if(op==='campaignResume')return lock_(()=>adminCampaignStatus_(req.period,'open',actor));
 if(op==='campaignCancel')return lock_(()=>adminCampaignStatus_(req.period,'cancelled',actor));
 throw Error('Unknown admin operation.');
}
function adminSummary_(actor){
 const readers=rows_(table_('Readers')).map(r=>({
  listed:r[8]===true,email:String(r[0]||''),status:String(r[1]||''),requested:iso_(r[3]),confirmed:iso_(r[4]),stopped:iso_(r[5]),source:String(r[6]||''),name:String(r[7]||'')
 }));
 const deliveries=rows_(table_('Deliveries')).map(r=>({
  period:String(r[0]||''),issue:String(r[1]||''),email:String(r[2]||''),status:String(r[3]||''),at:iso_(r[4])
 })).reverse();
 const campaigns=rows_(table_('Campaigns')).map(r=>({
  period:String(r[0]||''),issue:String(r[1]||''),cutoff:iso_(r[2]),status:String(r[3]||''),mailDate:String(r[4]||''),subject:String(r[5]||''),previewText:String(r[6]||'')
 })).reverse();
 const audit=rows_(ensureAuditSheet_()).map(r=>({
  at:iso_(r[0]),actorEmail:String(r[1]||''),actorRole:String(r[2]||''),action:String(r[3]||''),target:String(r[4]||''),details:String(r[5]||'')
 })).reverse();
 const thisMonth=day_(new Date()).slice(0,7);
 const monthlyGrowth={};
 let active=0,pending=0,stopped=0,newThisMonth=0;
 for(const r of readers){
  if(r.status==='active')active++;
  else if(r.status==='pending')pending++;
  else if(r.status==='stopped')stopped++;
  if(r.requested&&r.requested.slice(0,7)===thisMonth)newThisMonth++;
  if(r.confirmed){const m=r.confirmed.slice(0,7);monthlyGrowth[m]=(monthlyGrowth[m]||0)+1}
 }
 const failedDeliveries=deliveries.filter(d=>d.status!=='sent').length;
 return {
  ok:true,
  actor:actor?{email:actor.email,role:actor.role,name:actor.name}:null,
  counts:{total:readers.length,active,pending,stopped,newThisMonth,failedDeliveries},
  monthlyGrowth,readers,campaigns,deliveries:deliveries.slice(0,200),audit:audit.slice(0,150),
  quotaRemaining:MailApp.getRemainingDailyQuota()
 };
}
function adminSuppress_(email,actor){
 const target=String(email||'').trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,63}$/.test(target))throw Error('Enter a valid subscriber email address.');
 const sh=table_('Readers'),rows=rows_(sh),i=rows.findIndex(r=>String(r[0]||'').toLowerCase()===target);
 if(i<0)throw Error('Subscriber not found.');
 const r=rows[i];
 while(r.length<8)r.push('');
 r[1]='stopped';r[2]=token_();r[5]=new Date();
 sh.getRange(i+2,1,1,r.length).setValues([r]);
 logAudit_(actor,'suppress_subscriber',target,'Manually suppressed from future mailings.');
 return {ok:true};
}
function adminDeleteReader_(email,actor){
 const target=String(email||'').trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,63}$/.test(target))throw Error('Enter a valid subscriber email address.');
 for(const [tabName,colIdx] of [['Readers',0],['Deliveries',2]]){
  const sh=table_(tabName),rows=rows_(sh);
  for(let i=rows.length-1;i>=0;i--){
   if(String(rows[i][colIdx]||'').toLowerCase()===target)sh.deleteRow(i+2);
  }
 }
 logAudit_(actor,'delete_subscriber',target,'Deleted subscriber and delivery rows.');
 return {ok:true};
}
function adminSendTest_(req,actor){
 const to=String(req.to||actor?.email||ACCOUNT).trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,63}$/.test(to))throw Error('Enter a valid test recipient email.');
 const issue=published_().find(i=>i.id===req.issueId);
 if(!issue)throw Error('Select a published issue first.');
 const msg=renderMail_(issue,'',req.subject,req.previewText);
 msg.to=to;msg.subject='[Test] '+msg.subject;
 MailApp.sendEmail(msg);
 logAudit_(actor,'send_test_email',to,'Issue: '+issue.id);
 return {ok:true};
}
function adminCampaignCreate_(req,actor){
 const issueId=String(req.issueId||'').trim(),sendDate=String(req.sendDate||'').trim();
 if(!issueId||!/^\d{4}-\d\d-\d\d$/.test(sendDate))throw Error('Select an edition and valid send date.');
 const period='month-'+sendDate.slice(0,7);
 const sh=table_('Campaigns'),existing=rows_(sh);
 if(existing.some(r=>r[0]===period&&r[3]!=='cancelled'))throw Error('A campaign already exists for '+period+'. Duplicate monthly campaigns are blocked.');
 if(existing.some(r=>r[1]===issueId&&r[3]!=='cancelled'))throw Error('This edition already has an active or completed campaign.');
 sh.appendRow([period,issueId,new Date(),'open',sendDate,String(req.subject||'').slice(0,160),String(req.previewText||'').slice(0,180)]);
 logAudit_(actor,'campaign_create',period,'Issue: '+issueId+' · Send date: '+sendDate);
 return {ok:true};
}
function adminCampaignStatus_(period,next,actor){
 const cleanPeriod=String(period||'').trim();
 if(!/^(month-\d{4}-\d\d|post-[a-zA-Z0-9_-]{1,128})$/.test(cleanPeriod))throw Error('Invalid campaign period.');
 if(!['open','paused','cancelled'].includes(next))throw Error('Invalid campaign status.');
 const sh=table_('Campaigns'),rows=rows_(sh),i=rows.findIndex(r=>r[0]===cleanPeriod);
 if(i<0)throw Error('Campaign not found.');
 sh.getRange(i+2,4).setValue(next);
 logAudit_(actor,'campaign_'+next,cleanPeriod,'Updated campaign status to '+next);
 return {ok:true};
}
function signup_(q){
 const email=String(q.email||'').trim().toLowerCase();
 const name=String(q.name||'').replace(/[\r\n]+/g,' ').trim().slice(0,120);
 const ok={ok:true,message:'Thank you. Eligible addresses will receive SEEDS updates. If you previously unsubscribed, contact us to rejoin.'};
 if(q.website)return ok;
 if(q.consent!=='yes'||email.length>180||!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email))return {ok:false,message:'Check your email address and consent, then try again.'};
 const sh=table_('Readers'),rows=rows_(sh),now=new Date();
 const matches=r=>String(r[0]).trim().toLowerCase()===email;
 if(rows.some(r=>matches(r)&&(r[1]!=='pending'||r[5])))return ok;
 const i=rows.findIndex(matches);
 const p=props_(),v=JSON.parse(p.getProperty('REQUESTS')||'[]').filter(t=>now-t<86400000);
 if(v.length>=24)return {ok:false,message:'Today’s signup limit has been reached. Try again tomorrow.'};
 p.setProperty('REQUESTS',JSON.stringify(v.concat(+now)));
 // Confirmed is the legacy campaign eligibility timestamp. Source records how consent was given.
 const row=[email,'active',token_(),now,now,'',q.alertConsent==='yes'?'SEEDS alerts v3':'SEEDS monthly · direct website consent v2',name.replace(/^([=+@-])/,"'$1")];
 sh.getRange(i<0?sh.getLastRow()+1:i+2,1,1,row.length).setValues([row]);SpreadsheetApp.flush();
 return ok
}
function change_(q){
 const sh=table_('Readers'),rows=rows_(sh),i=rows.findIndex(x=>x[2]===q.token);
 if(i<0)return 'This link is no longer active. Please use the latest email.';
 const r=rows[i],now=new Date();
 while(r.length<8)r.push('');
 if(q.action==='confirm'){
  if(r[1]!=='pending'||now-new Date(r[3])>48*3600000)return 'This confirmation expired. Please sign up again.';
  r[1]='active';r[4]=now
 }else{r[1]='stopped';r[5]=now}
 r[2]=token_();sh.getRange(i+2,1,1,r.length).setValues([r]);
 return q.action==='confirm'?'Welcome to SEEDS. The next monthly letter will come to this address.':'You have unsubscribed from SEEDS.'
}
function frame_(body,foot){
 const p=config_();
 return '<div style="background:#fcf3e4;color:#2f1827;border-top:10px solid #ff682e"><div style="max-width:580px;margin:auto;padding:36px 6%;font:17px/1.7 Inter,Arial,sans-serif"><div style="font:54px/1 Fraunces,Georgia,serif;letter-spacing:-4px">S<i>ee</i>ds<span style="color:#ff682e">*</span></div><div style="font:12px/2 monospace;letter-spacing:2px;margin-bottom:32px">BY REBIRTH WORSHIP</div>'+body+'<div style="margin-top:40px;padding-top:20px;border-top:1px solid #2f1827;font-size:14px">Rebirth Worship<br>'+html_(p.CONTACT_LINE)+'<br>'+ACCOUNT+'<br>'+foot+'</div></div></div>'
}
function renderMail_(issue,token,subjectOverride,previewOverride){
 const link=config_().SITE_URL+'/#/seeds/'+encodeURIComponent(issue.id);
 const out=token?'https://rebirthworship.org/seeds/unsubscribe/#token='+token:'';
 const blocks=issue.blocks||(issue.article&&issue.article.blocks)||[];
 const author=issue.author||(issue.contributor&&issue.contributor.name)||'Rebirth Worship';
 const text=[],body=[];
 if(!blocks.length)throw Error('Missing article blocks. Republish in SEEDS Publisher or Studio.');
 if(issue.editorTable&&issue.editorTable.enabled&&issue.editorTable.name){
  const et=issue.editorTable;
  body.push('<div style="background:#f3e6d0;padding:18px;margin:0 0 28px;border-left:3px solid #2f1827"><div style="font:11px monospace;letter-spacing:1.5px;text-transform:uppercase">From the Editor’s Table — '+html_(et.name)+'</div>'+(et.editorialTitle?'<h3 style="margin:6px 0">'+html_(et.editorialTitle)+'</h3>':'')+(et.messageHtml?'<div>'+et.messageHtml+'</div>':'')+'</div>');
 }
 for(const b of blocks){
  if(b.kind==='hr'){body.push('<hr style="border:0;border-top:1px solid #2f182733;margin:28px 0">');continue}
  if(b.kind==='img')continue;
  let raw='',rich='';
  for(const r of b.runs||[]){
   const href=/^https:\/\/[^\s"<>]+$/i.test(r.u||'')?r.u:'';
   raw+=r.t+(href?' ('+href+')':'');
   const t=r.i?'<em>'+html_(r.t)+'</em>':html_(r.t);
   rich+=href?'<a style="color:#2f1827" href="'+html_(href)+'">'+t+'</a>':t
  }
  text.push(raw);
  body.push(b.kind==='blockquote'?'<blockquote style="border-left:3px solid #ff682e;padding-left:18px;margin:28px 0;font:italic 25px/1.3 Fraunces,Georgia,serif">'+rich+'</blockquote>':b.kind==='h2'?'<h2 style="font:italic 28px/1.25 Fraunces,Georgia,serif">'+rich+'</h2>':'<p>'+rich+'</p>')
 }
 if(issue.onRepeat&&issue.onRepeat.enabled&&issue.onRepeat.songTitle){
  body.push('<div style="border-top:1px solid #2f182744;padding-top:18px;margin-top:28px"><div style="font:11px monospace;text-transform:uppercase">On Repeat</div><p><strong>'+html_(issue.onRepeat.songTitle)+'</strong> — '+html_(issue.onRepeat.artist||'')+'</p>'+(issue.onRepeat.commentary?'<p>'+html_(issue.onRepeat.commentary)+'</p>':'')+'</div>');
 }
 if(issue.verseCarrying&&issue.verseCarrying.enabled&&issue.verseCarrying.text){
  body.push('<div style="border-top:1px solid #2f182744;padding-top:18px;margin-top:28px"><div style="font:11px monospace;text-transform:uppercase">A Verse I’m Carrying</div><p style="font:20px/1.35 Georgia,serif">“'+html_(issue.verseCarrying.text)+'”</p><p><strong>'+html_(issue.verseCarrying.reference||'')+'</strong> '+html_(issue.verseCarrying.translation||'')+'</p></div>');
 }
 const preheader=previewOverride?'<div style="display:none;max-height:0;overflow:hidden">'+html_(previewOverride)+'</div>':'';
 const footer='<a style="color:#2f1827" href="'+html_(link)+'">Read online</a>'+(out?' · <a style="color:#2f1827" href="'+html_(out)+'">Unsubscribe</a>':' · Editor proof');
 const content=frame_(preheader+'<h1 style="font:italic 38px/1.1 Fraunces,Georgia,serif;letter-spacing:-1px">'+html_(issue.title)+'</h1><p>'+html_(author)+(issue.reference?' · '+html_(issue.reference):'')+'</p>'+body.join(''),footer);
 if(Utilities.newBlob(content).getBytes().length>93000)throw Error('Email too long. Shorten and republish before sending.');
 const subj=(subjectOverride||'SEEDS | '+issue.title).replace(/[\r\n]+/g,' ').slice(0,150);
 return {name:'SEEDS by Rebirth Worship',replyTo:ACCOUNT,subject:subj,htmlBody:content,body:[issue.title,author,issue.reference||'',...text,link,config_().CONTACT_LINE,ACCOUNT,out?'Unsubscribe\n'+out:'Editor proof'].join('\n\n')}
}
function firestoreBase_(){
 const p=config_();
 return 'https://firestore.googleapis.com/v1/projects/'+p.PROJECT_ID+'/databases/'+encodeURIComponent(p.DATABASE_ID||'(default)')+'/documents';
}
function firestoreRequest_(url,method,data){
 const response=UrlFetchApp.fetch(url,{method,contentType:'application/json',payload:JSON.stringify(data),
  headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true});
 if(response.getResponseCode()!==200)throw Error('Firestore scheduler request failed: '+response.getResponseCode());
 return JSON.parse(response.getContentText());
}
function postDocs_(status){
 const structuredQuery={from:[{collectionId:'seeds_issues'}],where:{fieldFilter:{
  field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:status}}}};
 return firestoreRequest_(firestoreBase_()+':runQuery','post',{structuredQuery}).map(r=>r.document).filter(Boolean);
}
function releasePosts_(checkOnly){
 const docs=postDocs_('scheduled');
 if(checkOnly===true)return;
 for(const doc of docs){
  const post=JSON.parse(doc.fields.body.stringValue);
  if(post.autoRelease!==true||!post.id||!doc.name.endsWith('/'+post.id))continue;
  const due=Date.parse(post.scheduledDate+'T'+post.releaseTime+':00-06:00');
  if(!Number.isFinite(due)||due>Date.now())continue;
  const now=new Date().toISOString();
  Object.assign(post,{status:'published',workflowStage:'published',publishedAt:now,updatedAt:now,date:day_(new Date(now))});
  // A simultaneous cancellation or edit must win over this snapshot.
  const url=firestoreBase_()+'/seeds_issues/'+encodeURIComponent(post.id)+'?currentDocument.updateTime='+encodeURIComponent(doc.updateTime);
  firestoreRequest_(url,'patch',{fields:{...doc.fields,status:{stringValue:'published'},body:{stringValue:JSON.stringify(post)},at:{timestampValue:now}}});
 }
}
function alertDue_(post,now){
 const released=Date.parse(post.publishedAt);
 return ['list','all'].includes(post.alertAudience)&&Number.isFinite(released)&&day_(new Date(released+86400000))<=day_(now);
}
function eligibleAlert_(r,issue,history,now){
 if(r[1]!=='active'||!r[4]||!(new Date(r[4])<=new Date(issue.publishedAt)))return false;
 if(issue.alertAudience!=='all'&&!(issue.alertAudience==='list'&&r[8]===true))return false;
 return !history.some(d=>d[2]===r[0]&&(d[1]===issue.id||
  (r[6]!=='SEEDS alerts v3'&&day_(new Date(d[4])).slice(0,7)===day_(now).slice(0,7))));
}
function alertMail_(post,token){
 const url=config_().SITE_URL+'/#/seeds/'+encodeURIComponent(post.id);
 const stop='https://rebirthworship.org/seeds/unsubscribe/#token='+encodeURIComponent(token);
 const summary=String(post.summary||'').slice(0,500);
 return {name:'SEEDS by Rebirth Worship',replyTo:ACCOUNT,subject:('New on SEEDS | '+post.title).replace(/[\r\n]+/g,' ').slice(0,150),
  body:[post.title,summary,url,config_().CONTACT_LINE,'Unsubscribe: '+stop].join('\n\n'),
  htmlBody:frame_('<h1>'+html_(post.title)+'</h1><p>'+html_(summary)+'</p><a href="'+html_(url)+'">Read the post</a>','<a href="'+html_(stop)+'">Unsubscribe</a>')};
}
function published_(){
 const p=config_(),dbId=p.DATABASE_ID||'(default)';
 const base='https://firestore.googleapis.com/v1/projects/'+p.PROJECT_ID+'/databases/'+encodeURIComponent(dbId)+'/documents';
 const map={};
 const pubRes=UrlFetchApp.fetch(base+'/edition/public',{muteHttpExceptions:true});
 if(pubRes.getResponseCode()===200){
  const legacy=JSON.parse(JSON.parse(pubRes.getContentText()).fields.body.stringValue).seeds||[];
  for(const x of legacy)map[x.id]=x;
 }
 for(const doc of postDocs_('published')){
  const item=JSON.parse(doc.fields.body.stringValue);
  map[item.id]=item;
 }
 const out=Object.values(map);
 if(!out.length)throw Error('No public edition available. Check the project and publish in SEEDS Publisher.');
 return out;
}
function proof_(){
 const list=published_().sort((a,b)=>b.date.localeCompare(a.date)),id=config_().PROOF_ID;
 const issue=id?list.find(i=>i.id===id):list[0];
 if(!issue)throw Error('Check PROOF_ID or publish a web-only issue first.');
 const msg=renderMail_(issue,'');msg.to=ACCOUNT;msg.subject='[Proof] '+msg.subject;MailApp.sendEmail(msg)
}
function due_(issues,when){
 const now=day_(when);
 return issues.filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.send||'')&&x.send<=now&&new Date(now+'T12:00Z')-new Date(x.send+'T12:00Z')<28*86400000).sort((a,b)=>a.send.localeCompare(b.send))
}
function sendBatch_(){
 if(config_().DELIVERY!=='ON')return;
 const started=Date.now(),allPub=published_(),nowStr=day_(new Date());
 let allowance=Math.min(70,MailApp.getRemainingDailyQuota()-10);
 const campaignsSnapshot=rows_(table_('Campaigns'));
 const openCampaigns=campaignsSnapshot.filter(c=>!String(c[0]).startsWith('post-')&&c[3]==='open'&&(c[4] instanceof Date?day_(c[4]):String(c[4]||''))<=nowStr);
 const jobs=[];
 for(const c of openCampaigns){
  const iss=allPub.find(i=>i.id===c[1]);
  if(iss)jobs.push({period:c[0],issue:iss,subject:c[5]||'',preview:c[6]||''});
 }
 for(const issue of due_(allPub,new Date())){
  const period='month-'+issue.send.slice(0,7);
  if(!jobs.some(j=>j.period===period))jobs.push({period,issue,subject:'',preview:''});
 }
 for(const issue of allPub){
  if(!alertDue_(issue,new Date())||jobs.some(j=>j.issue.id===issue.id))continue;
  const period='post-'+issue.id;
  if(campaignsSnapshot.some(c=>c[1]===issue.id&&(c[0]!==period||c[3]!=='open')))continue;
  jobs.push({period,issue,alert:true});
 }
 for(const job of jobs){
  if(allowance<1)return;
  const period=job.period,issue=job.issue;
  const batch=lock_(()=>{
   const campaigns=table_('Campaigns'),prev=rows_(campaigns).find(v=>v[0]===period);
   if(prev&&(prev[1]!==issue.id||prev[3]!=='open'))return [];
   const cutoff=prev?new Date(prev[2]):new Date();
   if(job.alert){
    const history=rows_(table_('Deliveries'));
    const targets=rows_(table_('Readers')).filter(r=>eligibleAlert_(r,issue,history,new Date()));
    if(!prev)campaigns.appendRow([period,issue.id,new Date(issue.publishedAt),targets.length?'open':'complete',nowStr,'Post alert','']);
    else if(!targets.length)campaigns.getRange(rows_(campaigns).findIndex(c=>c[0]===period)+2,4).setValue('complete');
    return targets.map(r=>r[0]);
   }
   if(!prev)campaigns.appendRow([period,issue.id,cutoff,'open',issue.send,job.subject,job.preview]);
   const done=new Set(rows_(table_('Deliveries')).filter(v=>v[0]===period).map(v=>v[2]));
   return rows_(table_('Readers')).filter(r=>r[1]==='active'&&r[4]&&new Date(r[4])<=cutoff&&!done.has(r[0])).map(r=>r[0])
  });
  for(const email of batch){
   if(allowance<1||Date.now()-started>230000||MailApp.getRemainingDailyQuota()<=10||props_().getProperty('DELIVERY')!=='ON')return;
   lock_(()=>{
    const r=rows_(table_('Readers')).find(v=>v[0]===email&&v[1]==='active');
    if(!r)return;
    const sheet=table_('Deliveries');
    if(rows_(sheet).some(v=>v[0]===period&&v[2]===email))return;
    if(job.alert&&(!eligibleAlert_(r,issue,rows_(sheet),new Date())||!rows_(table_('Campaigns')).some(c=>c[0]===period&&c[3]==='open')))return;
    const msg=job.alert?alertMail_(issue,r[2]):renderMail_(issue,r[2],job.subject,job.preview);msg.to=email;
    sheet.appendRow([period,issue.id,email,'sending',new Date()]);SpreadsheetApp.flush();
    const status=sheet.getRange(sheet.getLastRow(),4);
    try{MailApp.sendEmail(msg);status.setValue('sent');allowance--}
    catch(err){status.setValue('review');throw Error('Delivery interrupted. Check the marked row before any retry.')}
   })
  }
 }
}
