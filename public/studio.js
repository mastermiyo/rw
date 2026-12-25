
let tab='seeds',editing=null,dirty=false,busy=false,opening=false,touched=false;
const tabs={seeds:'SEEDS',music:'Music',gatherings:'Gatherings',people:'People & Leadership',settings:'Site & design',backups:'Backups'};
const nouns={seeds:'letter',music:'release',gatherings:'gathering'};
const tones=['Orange','Lilac','Plum','Milk'];
const schema={
 seeds:[['title','Letter title'],['author','Byline'],['date','Issue date','date'],['reference','Scripture reference'],['tone','Cover colour',tones],['send','Email on (optional)','date',true],['summary','Archive introduction','textarea'],['html','Article HTML','textarea']],
 music:[['title','Release title'],['artist','Artist credits'],['date','Release date','date'],['type','Format',['Song','Live','Album','EP','Session']],['url','Listening link','url'],['platform','Platform','text',true],['video','Video link (YouTube links also appear on Home)','url',true],['note','Subtitle or liner note','textarea',true]],
 gatherings:[['title','Name'],['subtitle','Theme','text',true],['date','Gathering date','date'],['time','Start time in Regina','time'],['venue','Address'],['url','Registration link','url',true],['tone','Poster colour',tones],['note','Invitation','textarea',true]],
 settings:[['headline','Scripture reference'],['tagline','Welcome line'],['eyebrow','Fellowship label'],['theme','Appearance',['Rotate','Orange','Milk','Aubergine','Lilac','Ink','Clay']],['masthead','SEEDS lettering',['Varsity','Old English']],['motion','Motion on load',['On','Off']],['announcement','Top announcement','text',true],['email','Contact email','email'],['social','Social or music profile','url',true],['socialLabel','Profile label'],['intro','Introduction','textarea'],['about','Our story','textarea'],['mission','Mission statement','textarea',true],['vision','Vision statement','textarea',true],['council','Council members (one per line, Name | Role)','textarea',true],['youtube','Featured YouTube URL (overrides newest release video)','url',true],['videoTitle','Featured video title','text',true],['news','SEEDS invitation','textarea']]
};
function errorMsg(e){if(e?.code)return e.code+' · Check account, connection and Firebase setup.';try{const j=JSON.parse(e?.message||'');if(j?.operationType&&j?.error)return j.error+' · Check account, connection and Firebase setup.'}catch{}return e.message||String(e)}
function field([k,label,type='text',optional=false],v){
 const req=optional?'':'required',val=esc(v);
 return `<label>${esc(label)}${Array.isArray(type)?`<select name="${k}">${type.map(x=>`<option ${v===x?'selected':''}>${x}</option>`).join('')}</select>`:type==='textarea'?`<textarea ${req} name="${k}" maxlength="${k==='html'?32000:2300}">${val}</textarea>`:`<input ${req} name="${k}" type="${type}" value="${val}" maxlength="${k==='headline'?12:250}">`}</label>`
}
async function signIn(){try{await DB.login();render()}catch(e){notify(errorMsg(e))}}
function goTab(name){
 if(busy||touched&&!confirm('Discard unapplied form edits?'))return;
 tab=name;editing=null;touched=false;render()
}
async function logOut(){
 if(busy||(dirty||touched)&&!confirm('Leave unsaved changes and sign out?'))return;
 await DB.logout();dirty=touched=false;editing=null;render()
}
function studioPage(){
 let base=`<section class="desk"><div class="over">Rebirth Worship &nbsp; / &nbsp; Publishing</div>`;
 if(demo||(!ready&&problem))return base+`<h1>Sorry, not authorised.</h1><p class="lead">Studio is only available when connected and signed in with the Rebirth Worship Google account.</p>${problem?'<p>'+esc(problem)+'</p>':''}</section>`;
 if(!DB.allowed())return base+`<h1>Studio.</h1><p class="lead">Sign in with the authorized Rebirth Worship Google account.</p><button class="pill" onclick="signIn()" ${ready?'':'disabled'}>Sign in with Google</button></section>`;
 if(!active){
 if(!opening){opening=true;DB.open().then(()=>{if(isStudio()&&DB.allowed())render()}).catch(e=>{notify(errorMsg(e));$('#loading')&&($('#loading').textContent='Could not load draft. Check access and reload.')}).finally(()=>opening=false)}
 return base+'<h1>Studio.</h1><p id="loading">Opening your draft…</p><button class="under" onclick="logOut()">Sign out</button></section>'
 }
 return base+`<h1>Studio.</h1><div class="toolbar"><span class="state">${dirty?'Unsaved changes':'Revision '+revision}</span>
 <a class="pill" href="#/seeds/publisher">Open SEEDS Publisher ↗</a>
 <button class="under" onclick="previewSite()">Preview site</button><button class="pill outline" onclick="saveDraft(false)">Save draft</button><button class="pill" onclick="saveDraft(true)">Publish site</button><button class="under" onclick="logOut()">Sign out</button></div>
 <div class="tabbar">${Object.keys(tabs).map(k=>`<button aria-pressed="${tab===k}" onclick="goTab('${k}')">${tabs[k]}</button>`).join('')}</div>
 ${tab==='settings'?preferences():tab==='backups'?backups():tab==='people'?(typeof peopleStudioTab==='function'?peopleStudioTab():'<p>Leadership module unavailable.</p>'):editing?editor():entries()}</section>`
}
function entries(){
 const arr=[...draft[tab]].sort((a,b)=>b.date.localeCompare(a.date));
 return `<div class="toolbar"><h3>${tabs[tab]}</h3><div class="actions">${tab==='seeds'?'<a class="pill outline" href="#/seeds/publisher">SEEDS Publisher ↗</a>':''}<button class="pill" onclick="editEntry()">New ${nouns[tab]}</button></div></div>
 ${tab==='seeds'?'<p>Use <strong>SEEDS Publisher ↗</strong> above for full monthly issues (Editor’s Table, On Repeat, A Verse I’m Carrying, contributor invites, email campaigns and subscriber management), or manage quick archive entries below.</p>':''}
 ${arr.map(x=>`<div class="entry"><span class="mono">${esc(x.date)}</span><div>${esc(x.title)}<small>${esc(x.author||x.artist||x.venue)} ${x.send?' · Send '+esc(x.send):''}</small></div><button class="under" onclick="editEntry('${x.id}')">Edit</button><button class="under" onclick="removeEntry('${x.id}')">Remove</button></div>`).join('')||'<p>No entries yet.</p>'}`
}
function removeEntry(id){if(!confirm('Remove this entry from the draft?'))return;draft[tab]=draft[tab].filter(x=>x.id!==id);dirty=true;render()}
function editEntry(id){editing=id?clone(draft[tab].find(x=>x.id===id)):{date:today(),tone:'Orange',artist:'Rebirth Worship',author:'Rebirth Worship',html:'<p></p>',time:'17:30'};render()}
function editor(){
 const se=tab==='seeds';
 return `<form id="edit" oninput="touch()" onsubmit="event.preventDefault();applyEdit(true)"><div class="toolbar"><h3>${editing.id?'Edit':'New'} ${nouns[tab]}</h3><button type="button" class="under" onclick="goTab(tab)">Cancel</button></div>
 ${se?`<div class="importBox"><label>Import a contributor’s final HTML<input type="file" accept=".htm,.html,text/html" onchange="loadArticle(this)"></label>
 <p>Import replaces the current article. Check the byline and date. Only text, headings, quotations, italics and HTTPS links are kept. The editor removes styling and scripts.</p></div>`:''}
 ${tab==='music'?`<div class="importBox"><div id="artProof">${cover(editing)}</div><label>Upload cover (JPEG, PNG or WebP under 10 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadArt(this)"></label><p>Uploads are cropped to a square and compressed. Use a direct HTTPS image link instead to keep full resolution. A cover is required for each release.</p><label>Cover link<input type="url" name="cover" value="${esc(editing.cover)}" oninput="artLink(this.value)"></label><button class="under" type="button" onclick="clearArt()">Remove artwork</button></div>`:''}
 <div class="fields">${schema[tab].map(f=>field(f,editing[f[0]])).join('')}</div>
 ${se?'<p>Use &lt;p&gt; for paragraphs, &lt;h2&gt; for headings and &lt;blockquote&gt; for a quotation. Delivery begins on or after the send date in Regina. Approval is part of publishing the site.</p>':''}
 <div class="actions"><button class="pill">Apply to draft</button>${se?'<button type="button" class="pill outline" onclick="proof(false)">Read preview</button><button type="button" class="under" onclick="proof(true)">Download HTML</button>':''}</div><p class="feedback" role="alert"></p></form>`
}
function touch(){touched=true;$('.state').textContent='Unapplied form edits'}
function values(){return Object.fromEntries(Array.from(new FormData($('#edit'))).filter(([k])=>k).map(([k,v])=>[k,v.trim()]))}
function report(e){if($('.feedback'))$('.feedback').textContent=errorMsg(e);notify(errorMsg(e))}
function proof(file){
 try{const x=values();if(!letterMarkup(x.html))throw Error('Add an article first.');
 if(file)saveFile((slug(x.title)||'SEEDS')+'.html',letterFile(x));else pop(read(x,true))
 }catch(e){report(e)}
}
async function loadArticle(el){
 try{
 const file=el.files[0];if(!file)return;if(file.size>220000)throw Error('Choose a smaller HTML file.');
 const {blocks,meta}=readLetter(await file.text());if(!blocks.length)throw Error('No readable article found.');
 const form=$('#edit').elements;
 if(form.html.value!=='<p></p>'&&!confirm('Replace the current letter and clear its send date?'))return;
 for(const [k,val] of Object.entries(meta))if(val)form[k].value=k==='tone'?tone(val):val;
 form.html.value=cleanBlocks(blocks);form.send.value='';touch();notify('Imported. Review each field before publishing.')
 }catch(e){report(e)}finally{el.value=''}
}
function preferences(){
 return `<form id="edit" oninput="touch()" onsubmit="event.preventDefault();applyEdit(true)"><h3>Site &amp; design</h3><div class="fields">${schema.settings.map(f=>field(f,draft.settings[f[0]])).join('')}</div>
 <h3>Page order</h3><p>Change the menu labels and order. Select which links appear. Music and gatherings appear only after publication.</p>
 <div class="fields">${sections.map(k=>field(['label_'+k,tabs[k]||'About'],draft.settings.labels[k])).join('')}</div>
 ${['order','nav'].map(k=>`<div class="layout" id="${k}"><div class="mono">${k==='nav'?'Navigation':'Visible links'}</div>${draft.settings[k].map(x=>`<div class="entry" data-key="${x}"><span>${esc(draft.settings.labels[x])}</span>${k==='order'?`<label><input type="checkbox" ${draft.settings.hidden.includes(x)?'':'checked'}> Show</label>`:''}<button type="button" onclick="shiftRow(this,-1)">Earlier</button><button type="button" onclick="shiftRow(this,1)">Later</button></div>`).join('')}</div>`).join('')}<button class="pill">Apply to draft</button><p class="feedback" role="alert"></p></form>`
}
function shiftRow(button,step){const row=button.parentNode;if(step<0&&row.previousElementSibling?.dataset.key)row.previousElementSibling.before(row);if(step>0&&row.nextElementSibling)row.nextElementSibling.after(row);touch()}
function applyEdit(redraw){
 try{
 const form=$('#edit');if(!form||!form.reportValidity())return false;
 const valuesNow=values(),next=clone(draft);
 if(tab==='settings'){
 const s=next.settings;
 for(const f of schema.settings)s[f[0]]=valuesNow[f[0]];
 for(const k of sections)s.labels[k]=valuesNow['label_'+k];
 for(const k of ['order','nav'])s[k]=all('#'+k+' .entry').map(r=>r.dataset.key);
 s.hidden=all('#order .entry').filter(r=>!r.querySelector('input').checked).map(r=>r.dataset.key)
 }else{
 const x=valuesNow;
 if(tab==='music'){if(uploading)throw Error('Please wait for the cover to finish.');x.picture=x.cover?'':editing.picture||''}
 if(tab==='seeds'){x.html=letterMarkup(x.html);if(x.send&&x.send<today()&&x.send!==editing.send)throw Error('Pick today or a future email date.')}
 x.id=editing.id||slug(x.title)||'item-'+Date.now();
 if(!editing.id&&next[tab].some(y=>y.id===x.id))x.id=x.id.slice(0,55)+'-'+Date.now();
 next[tab]=[x,...next[tab].filter(y=>y.id!==x.id)]
 }
 valid(next);draft=next;dirty=true;touched=false;editing=null;if(redraw){render();notify('Applied. Save your draft or publish when ready.')}return true
 }catch(e){report(e);return false}
}
function previewSite(){if(touched&&!applyEdit(false))return;preview=true;playing=draft.settings.motion!=='Off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;location.hash='#/'}
async function saveDraft(publish){
 if(busy)return;
 if(touched&&!applyEdit(false))return;
 let planned=draft.seeds.filter(x=>x.send&&x.send>=today()).map(x=>x.send+' · '+x.title);
 if(publish&&!confirm('Publish the entire draft now?'+(planned.length?'\nScheduled mail (requires active mail service)\n'+planned.join('\n'):''))){render();return}
 busy=true;$('.desk').inert=true;
 try{await DB.write(publish);dirty=false;editing=null;
 if(publish){active=false}
 if(isStudio())render();notify(publish?'Published. Check the mailing sheet for delivery.':'Draft saved.')
 }catch(e){if(isStudio())render();notify(errorMsg(e))}finally{busy=false;if($('.desk'))$('.desk').inert=false}
}
function backups(){
 return `<h3>Backups</h3><p>Export the complete draft before major edits. Subscriber addresses stay in the private mailing sheet.</p>
 <button class="pill" onclick="saveFile('Rebirth-'+today()+'.json',JSON.stringify(draft,null,2),'application/json')">Export JSON</button>
 <div class="importBox"><label>Restore a trusted backup into the draft<input type="file" accept=".json" onchange="importDraft(this)"></label></div>
 <p>Prior publications. Restoring clears email dates to prevent accidental delivery.</p>${historyList.map((h,i)=>`<div class="entry"><span>${esc(new Date(h.at).toLocaleString())}</span><button class="under" onclick="restoreVersion(${i})">Restore draft</button></div>`).join('')||'<p>No prior publications.</p>'}`
}
function restore(data){valid(data);if(!confirm('Replace this working draft?'))return;data.seeds.forEach(x=>x.send='');draft=data;dirty=true;render();notify('Restored to draft. Review before publishing.')}
async function importDraft(el){try{if(el.files[0])restore(JSON.parse(await el.files[0].text()))}catch(e){report(e)}}
async function restoreVersion(i){try{restore(await DB.restore(i))}catch(e){report(e)}}

let uploading=false;
function artLink(url){editing.cover=url.trim();editing.picture='';$('#artProof').innerHTML=cover(editing);touch()}
function clearArt(){$('#edit').elements.cover.value='';artLink('')}
async function uploadArt(el){
 const file=el.files[0];if(!file||uploading)return;
 const row=editing;
 uploading=true;el.disabled=true;
 try{
 if(file.size>10000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 10 MB.');
 const image=await createImageBitmap(file);
 if(!el.isConnected||row!==editing){image.close();return}
 const c=document.createElement('canvas'),g=c.getContext('2d'),d=Math.min(image.width,image.height);
 let src;
 for(const n of [520,420,340,260,180]){
 c.width=c.height=n;g.fillStyle='#fcf3e4';g.fillRect(0,0,n,n);
 g.drawImage(image,(image.width-d)/2,(image.height-d)/2,d,d,0,0,n,n);
 src=c.toDataURL('image/jpeg',.81);if(src.length<40000)break
 }
 image.close();if(src.length>=40000)throw Error('Use a smaller image or an HTTPS link.');
 clearArt();row.picture=src;$('#artProof').innerHTML=cover(row)
 }catch(e){report(e)}finally{uploading=false;el.disabled=false;el.value=''}
}
