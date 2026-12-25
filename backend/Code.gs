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
 const headers={Readers:['Email','Status','Token','Requested','Confirmed','Stopped','Source'],Deliveries:['Period','Issue','Email','Status','At'],Campaigns:['Period','Issue','Audience cutoff','Status','Mail date']};
 for(const name in headers){
 const sh=ss.getSheetByName(name)||ss.insertSheet(name);
 if(!sh.getLastRow()){sh.appendRow(headers[name]);sh.setFrozenRows(1)}
 }
}
function install_(){
 init_();
 for(const t of ScriptApp.getProjectTriggers())if(t.getHandlerFunction()==='sendBatch_')ScriptApp.deleteTrigger(t);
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
function url_(){
 const u=config_().EXEC_URL;
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(u||''))throw Error('Set EXEC_URL to the current web app URL.');
 return u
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
 if(!e||!e.postData||e.postData.length>2400)return receipt_('Invalid request.');
 const q=e.parameter||{};
 if(q.action==='subscribe')return receipt_(lock_(()=>signup_(q)));
 if(['confirm','unsubscribe'].includes(q.action)&&/^[a-f0-9]{64}$/.test(q.token||''))return receipt_(lock_(()=>change_(q)));
 return receipt_('Please use the link from your email.')
 }catch(err){console.error('SEEDS request failed. Check deployment, script properties and quotas.');return receipt_('We could not complete your request. Please try again later or contact '+ACCOUNT+'.')}
}
function signup_(q){
 const email=String(q.email||'').trim().toLowerCase();
 const ok='If this address needs confirmation, check your inbox and spam folder. Already confirmed readers will keep receiving SEEDS.';
 if(q.website)return ok;
 if(q.consent!=='yes'||email.length>180||!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email))return 'Check your email address and consent, then try again.';
 const sh=table_('Readers'),rows=rows_(sh),i=rows.findIndex(x=>x[0]===email),now=new Date();
 if(i>=0&&(rows[i][1]==='active'||now-new Date(rows[i][3])<24*3600000))return ok;
 const p=props_(),v=JSON.parse(p.getProperty('REQUESTS')||'[]').filter(t=>now-t<86400000);
 if(v.length>=24||MailApp.getRemainingDailyQuota()<2)return 'Today’s confirmation limit has been reached. Try again tomorrow.';
 const token=token_(),url=url_()+'?action=confirm&token='+token;
 p.setProperty('REQUESTS',JSON.stringify(v.concat(+now)));
 const row=[email,'pending',token,now,'',i>=0?rows[i][5]:'','SEEDS monthly · website opt-in v1'];
 sh.getRange(i<0?sh.getLastRow()+1:i+2,1,1,row.length).setValues([row]);SpreadsheetApp.flush();
 const text='Confirm your request for SEEDS by Rebirth Worship. Open this link within 48 hours and press Confirm subscription. If you did not request SEEDS, ignore this email.';
 MailApp.sendEmail({to:email,subject:'Confirm your SEEDS subscription',name:'Rebirth Worship',replyTo:ACCOUNT,body:text+'\n\n'+url+'\n\n'+config_().CONTACT_LINE,htmlBody:frame_('<p>'+text+'</p><p><a style="color:#2f1827" href="'+html_(url)+'">Confirm my email</a></p>','')});
 return ok
}
function change_(q){
 const sh=table_('Readers'),rows=rows_(sh),i=rows.findIndex(x=>x[2]===q.token);
 if(i<0)return 'This link is no longer active. Please use the latest email.';
 const r=rows[i],now=new Date();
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
function renderMail_(issue,token){
 const link=config_().SITE_URL+'/#/seeds/'+encodeURIComponent(issue.id);
 const out=token?url_()+'?action=unsubscribe&token='+token:'';
 const text=[],body=[];
 if(!issue.blocks||!issue.blocks.length)throw Error('Missing article. Reapply and publish in Studio.');
 for(const b of issue.blocks){
 let raw='',rich='';
 for(const r of b.runs){
 const href=/^https:\/\/[^\s"<>]+$/i.test(r.u||'')?r.u:'';
 raw+=r.t+(href?' ('+href+')':'');
 const t=r.i?'<em>'+html_(r.t)+'</em>':html_(r.t);
 rich+=href?'<a style="color:#2f1827" href="'+html_(href)+'">'+t+'</a>':t
 }
 text.push(raw);
 body.push(b.kind==='blockquote'?'<blockquote style="border-left:3px solid #ff682e;padding-left:18px;margin:28px 0;font:italic 25px/1.3 Fraunces,Georgia,serif">'+rich+'</blockquote>':b.kind==='h2'?'<h2 style="font:italic 28px/1.25 Fraunces,Georgia,serif">'+rich+'</h2>':'<p>'+rich+'</p>')
 }
 const footer='<a style="color:#2f1827" href="'+html_(link)+'">Read online</a>'+(out?' · <a style="color:#2f1827" href="'+html_(out)+'">Unsubscribe</a>':' · Editor proof');
 const content=frame_('<h1 style="font:italic 38px/1.1 Fraunces,Georgia,serif;letter-spacing:-1px">'+html_(issue.title)+'</h1><p>'+html_(issue.author)+' · '+html_(issue.reference)+'</p>'+body.join(''),footer);
 if(Utilities.newBlob(content).getBytes().length>93000)throw Error('Email too long. Shorten and republish before sending.');
 return {name:'SEEDS by Rebirth Worship',replyTo:ACCOUNT,subject:'SEEDS | '+issue.title.replace(/[\r\n]+/g,' ').slice(0,145),htmlBody:content,body:[issue.title,issue.author,issue.reference,...text,link,config_().CONTACT_LINE,ACCOUNT,out?'Unsubscribe\n'+out:'Editor proof'].join('\n\n')}
}
function published_(){
 const p=config_(),dbId=p.DATABASE_ID||'(default)';
 const url='https://firestore.googleapis.com/v1/projects/'+p.PROJECT_ID+'/databases/'+encodeURIComponent(dbId)+'/documents/edition/public';
 const response=UrlFetchApp.fetch(url,{muteHttpExceptions:true});
 if(response.getResponseCode()!==200)throw Error('No public edition available. Check the project and publish in Studio.');
 return JSON.parse(JSON.parse(response.getContentText()).fields.body.stringValue).seeds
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
 const started=Date.now(),due=due_(published_(),new Date());
 let allowance=Math.min(70,MailApp.getRemainingDailyQuota()-10);
 for(const issue of due){
 if(allowance<1)return;
 const period='month-'+issue.send.slice(0,7);
 const batch=lock_(()=>{
 const campaigns=table_('Campaigns'),prev=rows_(campaigns).find(v=>v[0]===period);
 if(prev&&(prev[1]!==issue.id||prev[3]!=='open'))return [];
 const cutoff=prev?new Date(prev[2]):new Date();
 if(!prev)campaigns.appendRow([period,issue.id,cutoff,'open',issue.send]);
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
 const msg=renderMail_(issue,r[2]);msg.to=email;
 sheet.appendRow([period,issue.id,email,'sending',new Date()]);SpreadsheetApp.flush();
 const status=sheet.getRange(sheet.getLastRow(),4);
 try{MailApp.sendEmail(msg);status.setValue('sent');allowance--}
 catch(err){status.setValue('review');throw Error('Delivery interrupted. Check the marked row before any retry.')}
 })
 }
 }
}

