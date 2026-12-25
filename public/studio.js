
let tab='seeds',editing=null,dirty=false,busy=false,opening=false,touched=false,seoPreviewTarget='home',seoPubTarget='';
const tabs={seeds:'SEEDS',music:'Music',gatherings:'Gatherings',homepage:'Homepage Experience',people:'People & Leadership',seo:'Social Sharing & SEO',settings:'Site & design',backups:'Backups'};
const nouns={seeds:'letter',music:'release',gatherings:'gathering'};
const tones=['Orange','Lilac','Plum','Milk'];
const schema={
 seeds:[['title','Letter title'],['author','Byline'],['date','Issue date','date'],['reference','Scripture reference'],['tone','Cover colour',tones],['send','Email on (optional)','date',true],['summary','Archive introduction','textarea'],['html','Article HTML','textarea']],
 music:[['title','Release title'],['artist','Artist credits'],['date','Release date','date'],['type','Format',['Song','Live','Album','EP','Session']],['url','Listening link','url'],['platform','Platform','text',true],['video','Video link (YouTube links also appear on Home)','url',true],['note','Subtitle or liner note','textarea',true]],
 gatherings:[['title','Name'],['subtitle','Theme','text',true],['date','Gathering date','date'],['endDate','End date (optional)','date',true],['time','Start time in Regina','time'],['venue','Address'],['url','Registration link','url',true],['tone','Poster colour',tones],['status','Publication status',['published','draft','cancelled','archived']],['featuredHomepage','Feature on homepage when eligible','checkbox',true],['note','Invitation','textarea',true]],
 settings:[['headline','Scripture reference'],['tagline','Welcome line'],['eyebrow','Fellowship label'],['theme','Appearance',['Rotate','Orange','Milk','Aubergine','Lilac','Ink','Clay']],['masthead','SEEDS lettering',['Varsity','Old English']],['motion','Motion on load',['On','Off']],['announcement','Top announcement','text',true],['email','Contact email','email'],['social','Social or music profile','url',true],['socialLabel','Profile label'],['intro','Introduction','textarea'],['about','Our story','textarea'],['mission','Mission statement','textarea',true],['vision','Vision statement','textarea',true],['council','Council members (one per line, Name | Role)','textarea',true],['youtube','Featured YouTube URL (overrides newest release video)','url',true],['videoTitle','Featured video title','text',true],['news','SEEDS invitation','textarea']]
};
function errorMsg(e){
 if(e?.code==='auth/unauthorized-domain'){
  const host=typeof location!=='undefined'?location.hostname:'this domain';
  return `auth/unauthorized-domain · "${host}" is not in Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
 }
 if(e?.code)return e.code+' · Check account, connection and Firebase setup.';
 try{const j=JSON.parse(e?.message||'');if(j?.operationType&&j?.error)return j.error+' · Check account, connection and Firebase setup.'}catch{}
 return e.message||String(e)
}
function field([k,label,type='text',optional=false],v){
 if(type==='checkbox')return `<label class="agree"><input type="checkbox" name="${k}" ${v?'checked':''}> ${esc(label)}</label>`;
 const req=optional?'':'required',val=esc(v);
 return `<label>${esc(label)}${Array.isArray(type)?`<select name="${k}">${type.map(x=>`<option value="${esc(x)}" ${v===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`:type==='textarea'?`<textarea ${req} name="${k}" maxlength="${k==='html'?32000:2300}">${val}</textarea>`:`<input ${req} name="${k}" type="${type}" value="${val}" maxlength="${k==='headline'?12:250}">`}</label>`
}
async function signIn(){try{await DB.login();render()}catch(e){report(e)}}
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
 if(!DB.allowed())return base+`<h1>Studio.</h1><p class="lead">Sign in with the authorized Rebirth Worship Google account.</p><button class="pill" onclick="signIn()" ${ready?'':'disabled'}>Sign in with Google</button><p class="feedback" role="alert"></p></section>`;
 if(!active){
 if(!opening){opening=true;DB.open().then(()=>{if(isStudio()&&DB.allowed())render()}).catch(e=>{notify(errorMsg(e));$('#loading')&&($('#loading').textContent='Could not load draft. Check access and reload.')}).finally(()=>opening=false)}
 return base+'<h1>Studio.</h1><p id="loading">Opening your draft…</p><button class="under" onclick="logOut()">Sign out</button></section>'
 }
 return base+`<h1>Studio.</h1><div class="toolbar"><span class="state">${dirty?'Unsaved changes':'Revision '+revision}</span>
 <a class="pill" href="#/seeds/publisher">Open SEEDS Publisher ↗</a>
 <button class="under" onclick="previewSite()">Preview site</button><button class="pill outline" onclick="saveDraft(false)">Save draft</button><button class="pill" onclick="saveDraft(true)">Publish site</button><button class="under" onclick="logOut()">Sign out</button></div>
 <div class="tabbar">${Object.keys(tabs).map(k=>`<button aria-pressed="${tab===k}" onclick="goTab('${k}')">${tabs[k]}</button>`).join('')}</div>
 ${tab==='settings'?preferences():tab==='homepage'?homepageTab():tab==='backups'?backups():tab==='seo'?seoStudioTab():tab==='people'?(typeof peopleStudioTab==='function'?peopleStudioTab():'<p>Leadership module unavailable.</p>'):editing?editor():entries()}</section>`
}
function entries(){
 const arr=[...draft[tab]].sort((a,b)=>b.date.localeCompare(a.date));
 return `<div class="toolbar"><h3>${tabs[tab]}</h3><div class="actions">${tab==='seeds'?'<a class="pill outline" href="#/seeds/publisher">SEEDS Publisher ↗</a>':''}<button class="pill" onclick="editEntry()">New ${nouns[tab]}</button></div></div>
 ${tab==='seeds'?'<p>Use <strong>SEEDS Publisher ↗</strong> above for full monthly issues (Editor’s Table, On Repeat, A Verse I’m Carrying, contributor invites, email campaigns and subscriber management), or manage quick archive entries below.</p>':''}
 ${arr.map(x=>`<div class="entry"><span class="mono">${esc(x.date)}</span><div>${esc(x.title)}<small>${esc(x.author||x.artist||x.venue)}${x.status&&x.status!=='published'?' · '+esc(x.status):''}${x.featuredHomepage?' · Featured on Home':''}${x.send?' · Send '+esc(x.send):''}</small></div><button class="under" onclick="editEntry('${x.id}')">Edit</button><button class="under" onclick="removeEntry('${x.id}')">Remove</button></div>`).join('')||'<p>No entries yet.</p>'}`
}
function removeEntry(id){if(!confirm('Remove this entry from the draft?'))return;draft[tab]=draft[tab].filter(x=>x.id!==id);dirty=true;render()}
function editEntry(id){editing=id?clone(draft[tab].find(x=>x.id===id)):{date:today(),tone:'Orange',artist:'Rebirth Worship',author:'Rebirth Worship',html:'<p></p>',time:'17:30',status:'published',featuredHomepage:false};render()}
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
function touch(){touched=true;$('.state').textContent='Unapplied form edits';if(tab==='seo')updateSeoPreviewDom()}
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
 }else if(tab==='seo'){
 next.settings.seo={
  ...SEEDS_DEFAULTS.SEO,
  ...(next.settings.seo||{}),
  siteName:valuesNow.siteName||'Rebirth Worship',
  siteUrl:valuesNow.siteUrl||SEEDS_DEFAULTS.SEO.siteUrl,
  defaultImageMode:valuesNow.defaultImageMode==='custom'?'custom':'auto',
  defaultImage:valuesNow.defaultImage||'',
  homeTitle:valuesNow.homeTitle,homeDescription:valuesNow.homeDescription,
  seedsTitle:valuesNow.seedsTitle,seedsDescription:valuesNow.seedsDescription,
  aboutTitle:valuesNow.aboutTitle,aboutDescription:valuesNow.aboutDescription,
  boardTitle:valuesNow.boardTitle,boardDescription:valuesNow.boardDescription,
  councilTitle:valuesNow.councilTitle,councilDescription:valuesNow.councilDescription,
  editorialTitle:valuesNow.editorialTitle,editorialDescription:valuesNow.editorialDescription,
  musicTitle:valuesNow.musicTitle,musicDescription:valuesNow.musicDescription,
  gatheringsTitle:valuesNow.gatheringsTitle,gatheringsDescription:valuesNow.gatheringsDescription
 };
 }else if(tab==='homepage'){
 const el=form.elements;
 next.settings.homepage={
  marqueeEnabled:Boolean(el.marqueeEnabled?.checked),
  marqueeText:String(el.marqueeText?.value||'').trim()||SEEDS_DEFAULTS.HOMEPAGE.marqueeText,
  marqueeSpeed:['Slow','Medium','Fast'].includes(el.marqueeSpeed?.value)?el.marqueeSpeed.value:'Slow',
  marqueeDirection:['Right to left','Left to right'].includes(el.marqueeDirection?.value)?el.marqueeDirection.value:'Right to left',
  carouselEnabled:Boolean(el.carouselEnabled?.checked),
  carouselAuto:Boolean(el.carouselAuto?.checked),
  carouselInterval:Number(el.carouselInterval?.value||5),
  eventAnnouncementEnabled:Boolean(el.eventAnnouncementEnabled?.checked),
  eventWindowDays:Number(el.eventWindowDays?.value||30),
  eventPrefix:String(el.eventPrefix?.value||'').trim()||'UPCOMING',
  eventSelection:['Automatic','Rotate'].includes(el.eventSelection?.value)?el.eventSelection.value:'Automatic',
  featuredEventId:String(el.featuredEventId?.value||'').trim()
 };
 }else{
 const x=valuesNow;
 if(tab==='music'){if(uploading)throw Error('Please wait for the cover to finish.');x.picture=x.cover?'':editing.picture||''}
 if(tab==='gatherings'){x.featuredHomepage=Boolean(form.elements.featuredHomepage?.checked);x.status=form.elements.status?.value||'published'}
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

function seoSettings(){
 return {...SEEDS_DEFAULTS.SEO,...(draft?.settings?.seo||{})};
}
function seoAllPublications(){
 const map=new Map();
 for(const x of (draft?.seeds||[]))map.set(x.id,{...x,_source:'draft'});
 if(typeof seedsIssues!=='undefined'){
  for(const x of seedsIssues)if(x.status==='published'||!x.status)map.set(x.id,{...x,_source:'seeds_issues'});
 }
 return [...map.values()].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
}
function seoCardSpec(target,curSeo){
 const s=curSeo||seoSettings();
 const site=(s.siteUrl||SEEDS_DEFAULTS.SEO.siteUrl).replace(/\/+$/,'');
 const customDefault=(s.defaultImageMode==='custom'&&s.defaultImage)?(safeImage(s.defaultImage)||'/og/custom-default.png'):'/og/home.png';
 if(target==='seeds')return {title:s.seedsTitle,desc:s.seedsDescription,img:'/og/seeds.png',url:site+'/seeds'};
 if(target==='about')return {title:s.aboutTitle,desc:s.aboutDescription,img:'/og/about.png',url:site+'/about'};
 if(target==='board')return {title:s.boardTitle,desc:s.boardDescription,img:'/og/board.png',url:site+'/board'};
 if(target==='council')return {title:s.councilTitle,desc:s.councilDescription,img:'/og/council.png',url:site+'/council'};
 if(target==='editorial')return {title:s.editorialTitle,desc:s.editorialDescription,img:'/og/editorial.png',url:site+'/editorial-team'};
 if(target==='music')return {title:s.musicTitle,desc:s.musicDescription,img:'/og/music.png',url:site+'/music'};
 if(target==='gatherings')return {title:s.gatheringsTitle,desc:s.gatheringsDescription,img:'/og/gatherings.png',url:site+'/gatherings'};
 if(target.startsWith('issue:')){
  const id=target.slice(6);
  const iss=seoAllPublications().find(x=>x.id===id);
  if(iss){
   const author=iss.contributor?.name||iss.author||'Rebirth Worship';
   const img=(iss.seoImageMode==='custom'&&iss.seoImage)?safeImage(iss.seoImage):'/og/seeds-'+encodeURIComponent(iss.id)+'.png';
   return {title:(iss.seoTitle||iss.title)+' | SEEDS by Rebirth Worship',desc:iss.seoDescription||iss.summary||`Read ${iss.title} by ${author} in SEEDS by Rebirth Worship.`,img,url:site+'/seeds/'+encodeURIComponent(iss.id)};
  }
 }
 return {title:s.homeTitle,desc:s.homeDescription,img:customDefault,url:site+'/'};
}
function seoPreviewMarkup(spec){
 let domain='gen-lang-client-0268159249.web.app';
 try{domain=new URL(spec.url).host}catch{}
 return `<div class="seoPreviewGrid">
  <div class="seoCardMock og">
   <div class="mono">Open Graph / Facebook / LinkedIn Preview</div>
   <div class="seoCardBox">
    <img src="${esc(spec.img)}" alt="Open Graph sharing preview" onerror="this.src='/og/home.png'">
    <div class="seoCardMeta">
     <small>${esc(domain.toUpperCase())}</small>
     <strong>${esc(spec.title)}</strong>
     <p>${esc(spec.desc)}</p>
    </div>
   </div>
  </div>
  <div class="seoCardMock tw">
   <div class="mono">X / Twitter Large Image Card Preview</div>
   <div class="seoCardBox">
    <div class="seoTwImgWrap">
     <img src="${esc(spec.img)}" alt="X summary large image preview" onerror="this.src='/og/home.png'">
     <span class="seoTwTitle">${esc(spec.title)}</span>
    </div>
    <div class="seoCardMeta">
     <small>From ${esc(domain)} · summary_large_image</small>
     <p>${esc(spec.desc)}</p>
    </div>
   </div>
  </div>
 </div>`;
}
function updateSeoPreviewDom(){
 const wrap=$('#seoLiveCards');if(!wrap||!$('#edit'))return;
 const f=new FormData($('#edit'));
 const liveSeo={
  ...seoSettings(),
  siteUrl:String(f.get('siteUrl')||SEEDS_DEFAULTS.SEO.siteUrl).trim(),
  defaultImageMode:String(f.get('defaultImageMode')||'auto'),
  defaultImage:String(f.get('defaultImage')||'').trim(),
  homeTitle:String(f.get('homeTitle')||'').trim()||SEEDS_DEFAULTS.SEO.homeTitle,
  homeDescription:String(f.get('homeDescription')||'').trim()||SEEDS_DEFAULTS.SEO.homeDescription,
  seedsTitle:String(f.get('seedsTitle')||'').trim()||SEEDS_DEFAULTS.SEO.seedsTitle,
  seedsDescription:String(f.get('seedsDescription')||'').trim()||SEEDS_DEFAULTS.SEO.seedsDescription,
  aboutTitle:String(f.get('aboutTitle')||'').trim()||SEEDS_DEFAULTS.SEO.aboutTitle,
  aboutDescription:String(f.get('aboutDescription')||'').trim()||SEEDS_DEFAULTS.SEO.aboutDescription,
  boardTitle:String(f.get('boardTitle')||'').trim()||SEEDS_DEFAULTS.SEO.boardTitle,
  boardDescription:String(f.get('boardDescription')||'').trim()||SEEDS_DEFAULTS.SEO.boardDescription,
  councilTitle:String(f.get('councilTitle')||'').trim()||SEEDS_DEFAULTS.SEO.councilTitle,
  councilDescription:String(f.get('councilDescription')||'').trim()||SEEDS_DEFAULTS.SEO.councilDescription,
  editorialTitle:String(f.get('editorialTitle')||'').trim()||SEEDS_DEFAULTS.SEO.editorialTitle,
  editorialDescription:String(f.get('editorialDescription')||'').trim()||SEEDS_DEFAULTS.SEO.editorialDescription,
  musicTitle:String(f.get('musicTitle')||'').trim()||SEEDS_DEFAULTS.SEO.musicTitle,
  musicDescription:String(f.get('musicDescription')||'').trim()||SEEDS_DEFAULTS.SEO.musicDescription,
  gatheringsTitle:String(f.get('gatheringsTitle')||'').trim()||SEEDS_DEFAULTS.SEO.gatheringsTitle,
  gatheringsDescription:String(f.get('gatheringsDescription')||'').trim()||SEEDS_DEFAULTS.SEO.gatheringsDescription
 };
 wrap.innerHTML=seoPreviewMarkup(seoCardSpec(seoPreviewTarget,liveSeo));
}
async function uploadOgArt(el,targetInputId,afterCb){
 const file=el.files[0];if(!file||uploading)return;
 uploading=true;el.disabled=true;
 try{
  if(file.size>12000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP image under 12 MB.');
  const img=await createImageBitmap(file);
  const ratio=1200/630,srcRatio=img.width/img.height;
  let sx=0,sy=0,sw=img.width,sh=img.height;
  if(srcRatio>ratio){sw=Math.round(img.height*ratio);sx=Math.round((img.width-sw)/2)}
  else if(srcRatio<ratio){sh=Math.round(img.width/ratio);sy=Math.round((img.height-sh)/2)}
  const c=document.createElement('canvas'),g=c.getContext('2d');
  let out='';
  for(const [w,h,q] of [[1200,630,.82],[960,504,.80],[800,420,.78]]){
   c.width=w;c.height=h;g.fillStyle='#fcf3e4';g.fillRect(0,0,w,h);
   g.drawImage(img,sx,sy,sw,sh,0,0,w,h);
   out=c.toDataURL('image/jpeg',q);
   if(out.length<85000)break;
  }
  img.close();
  if(out.length>=110000)throw Error('Compressed upload is still too large for Firestore. Host the 1200x630 image via HTTPS and paste its URL instead.');
  const inp=document.getElementById(targetInputId);
  if(inp){inp.value=out}
  if(afterCb)afterCb(out);
  touch();notify('1200x630 sharing artwork ready. Apply & publish to save.');
 }catch(e){report(e)}finally{uploading=false;el.disabled=false;el.value=''}
}
function clearOgDefaultArt(){
 const inp=document.getElementById('seoDefaultImageUrl');
 if(inp)inp.value='';
 const modeSel=$('#edit')?.elements?.defaultImageMode;
 if(modeSel)modeSel.value='auto';
 touch();
}
function setSeoPreviewTarget(v){seoPreviewTarget=v;updateSeoPreviewDom()}
function selectSeoPubOverride(id){seoPubTarget=id;render()}
async function savePubSeoOverride(e){
 e.preventDefault();
 if(!seoPubTarget)return;
 const f=new FormData(e.target);
 const seoTitle=String(f.get('pubSeoTitle')||'').trim();
 const seoDescription=String(f.get('pubSeoDescription')||'').trim();
 const seoImageMode=String(f.get('pubSeoImageMode')||'auto')==='custom'?'custom':'auto';
 const seoImage=String(f.get('pubSeoImage')||'').trim();
 if(seoImage&&!https(seoImage)&&!/^data:image\/(jpeg|png|webp);base64,/i.test(seoImage)){notify('Use an uploaded JPEG/PNG/WebP or HTTPS image URL.');return}
 const draftIdx=(draft.seeds||[]).findIndex(x=>x.id===seoPubTarget);
 let saved=false;
 if(draftIdx>=0){
  const copy=clone(draft);
  copy.seeds[draftIdx]={...copy.seeds[draftIdx],seoTitle,seoDescription,seoImageMode,seoImage};
  valid(copy);draft=copy;dirty=true;saved=true;
 }
 if(typeof seedsIssues!=='undefined'){
  const liveIss=seedsIssues.find(x=>x.id===seoPubTarget);
  if(liveIss){
   try{
    await SEEDS_DB.publishIssue({...liveIss,seoTitle,seoDescription,seoImageMode,seoImage},liveIss.status||'published');
    saved=true;
   }catch(err){report(err);return}
  }
 }
 if(saved){notify('Publication metadata updated.');render()}
}

function seoStudioTab(){
 const s=seoSettings();
 const pubs=seoAllPublications();
 if(!seoPubTarget&&pubs.length)seoPubTarget=pubs[0].id;
 const selPub=pubs.find(x=>x.id===seoPubTarget)||null;
 const spec=seoCardSpec(seoPreviewTarget,s);
 return `<div class="seoDesk">
  <div class="importBox">
   <h3>Free Hosting (Firebase Spark) &amp; Crawler Compatibility</h3>
   <p>Firebase Spark hosts static HTML files and PNG cards without paid server-side Cloud Functions. Clean crawler URLs (<code>/seeds/slug</code>, <code>/about</code>, <code>/board</code>), <code>sitemap.xml</code>, and <code>1200×630</code> PNG cards (<code>/og/*.png</code>) are pre-built from live Firestore during <code>npm run build -- --production</code>. After publishing metadata or new issues in Studio or SEEDS Publisher, run <code>firebase deploy --only hosting</code> to refresh static HTML and sharing images on Firebase Hosting (automatic real-time regeneration on every external crawler hit without redeploying requires Blaze Cloud Functions or Cloud Run).</p>
  </div>

  <h3>Live Social Card Previews</h3>
  <div class="toolbar">
   <label>Preview page or publication
    <select onchange="setSeoPreviewTarget(this.value)">
     <option value="home" ${seoPreviewTarget==='home'?'selected':''}>Homepage (1224 Artwork)</option>
     <option value="seeds" ${seoPreviewTarget==='seeds'?'selected':''}>SEEDS Landing (Aubergine Varsity)</option>
     <option value="about" ${seoPreviewTarget==='about'?'selected':''}>About Rebirth Worship</option>
     <option value="board" ${seoPreviewTarget==='board'?'selected':''}>Board of Directors</option>
     <option value="council" ${seoPreviewTarget==='council'?'selected':''}>Council &amp; Leadership</option>
     <option value="editorial" ${seoPreviewTarget==='editorial'?'selected':''}>SEEDS Editorial Team</option>
     <option value="music" ${seoPreviewTarget==='music'?'selected':''}>Music</option>
     <option value="gatherings" ${seoPreviewTarget==='gatherings'?'selected':''}>Gatherings</option>
     ${pubs.map(x=>`<option value="issue:${esc(x.id)}" ${seoPreviewTarget==='issue:'+x.id?'selected':''}>SEEDS Issue: ${esc(x.title)}</option>`).join('')}
    </select>
   </label>
   <div class="actions">
    <a class="under" href="/sitemap.xml" target="_blank" rel="noopener">View sitemap.xml ↗</a>
    <a class="under" href="/robots.txt" target="_blank" rel="noopener">View robots.txt ↗</a>
   </div>
  </div>
  <div id="seoLiveCards">${seoPreviewMarkup(spec)}</div>

  <form id="edit" oninput="touch()" onsubmit="event.preventDefault();applyEdit(true)">
   <h3>Default Sharing Artwork &amp; Global Metadata</h3>
   <div class="importBox">
    <div class="fields">
     <label>Homepage Artwork Source
      <select name="defaultImageMode" onchange="touch()">
       <option value="auto" ${s.defaultImageMode!=='custom'?'selected':''}>Automatic (1224 Signature Brand Card)</option>
       <option value="custom" ${s.defaultImageMode==='custom'?'selected':''}>Custom 1200 × 630 Artwork</option>
      </select>
     </label>
     <label>Custom Artwork URL (HTTPS image or uploaded below)
      <input id="seoDefaultImageUrl" name="defaultImage" type="text" value="${esc(s.defaultImage||'')}" placeholder="https://...">
     </label>
    </div>
    <div class="actions">
     <label>Upload Custom 1200 × 630 Image (JPEG/PNG/WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadOgArt(this,'seoDefaultImageUrl',()=>{$('#edit').elements.defaultImageMode.value='custom'})"></label>
     <button type="button" class="under" onclick="clearOgDefaultArt()">Revert to automatic 1224 artwork</button>
    </div>
   </div>

   <div class="fields">
    <label>Site Name<input name="siteName" required maxlength="80" value="${esc(s.siteName)}"></label>
    <label>Canonical HTTPS Site URL<input name="siteUrl" type="url" required maxlength="200" value="${esc(s.siteUrl)}" placeholder="https://gen-lang-client-0268159249.web.app"></label>
    <label>Homepage Title<input name="homeTitle" required maxlength="120" value="${esc(s.homeTitle)}"></label>
    <label>Homepage Description<textarea name="homeDescription" required maxlength="300">${esc(s.homeDescription)}</textarea></label>
    <label>SEEDS Landing Title<input name="seedsTitle" required maxlength="120" value="${esc(s.seedsTitle)}"></label>
    <label>SEEDS Landing Description<textarea name="seedsDescription" required maxlength="300">${esc(s.seedsDescription)}</textarea></label>
    <label>About Page Title<input name="aboutTitle" required maxlength="120" value="${esc(s.aboutTitle)}"></label>
    <label>About Page Description<textarea name="aboutDescription" required maxlength="300">${esc(s.aboutDescription)}</textarea></label>
    <label>Board of Directors Title<input name="boardTitle" required maxlength="120" value="${esc(s.boardTitle)}"></label>
    <label>Board of Directors Description<textarea name="boardDescription" required maxlength="300">${esc(s.boardDescription)}</textarea></label>
    <label>Council &amp; Leadership Title<input name="councilTitle" required maxlength="120" value="${esc(s.councilTitle)}"></label>
    <label>Council &amp; Leadership Description<textarea name="councilDescription" required maxlength="300">${esc(s.councilDescription)}</textarea></label>
    <label>Editorial Team Title<input name="editorialTitle" required maxlength="120" value="${esc(s.editorialTitle)}"></label>
    <label>Editorial Team Description<textarea name="editorialDescription" required maxlength="300">${esc(s.editorialDescription)}</textarea></label>
    <label>Music Page Title<input name="musicTitle" required maxlength="120" value="${esc(s.musicTitle)}"></label>
    <label>Music Page Description<textarea name="musicDescription" required maxlength="300">${esc(s.musicDescription)}</textarea></label>
    <label>Gatherings Page Title<input name="gatheringsTitle" required maxlength="120" value="${esc(s.gatheringsTitle)}"></label>
    <label>Gatherings Page Description<textarea name="gatheringsDescription" required maxlength="300">${esc(s.gatheringsDescription)}</textarea></label>
   </div>
   <div class="actions"><button class="pill">Apply SEO settings to draft</button></div>
   <p class="feedback" role="alert"></p>
  </form>

  <div class="seoPubBox">
   <h3>Override Individual Publication Metadata</h3>
   ${!pubs.length?'<p>No published SEEDS editions found yet. Create or publish an issue in SEEDS Publisher first.</p>':`
   <label>Select SEEDS Publication
    <select onchange="selectSeoPubOverride(this.value)">
     ${pubs.map(x=>`<option value="${esc(x.id)}" ${seoPubTarget===x.id?'selected':''}>${x.issueNumber?'#'+x.issueNumber+' · ':''}${esc(x.title)} (${esc(x._source)})</option>`).join('')}
    </select>
   </label>
   ${selPub?`<form onsubmit="savePubSeoOverride(event)" class="seoPubForm">
    <div class="fields">
     <label>Override Social Title<input name="pubSeoTitle" maxlength="140" value="${esc(selPub.seoTitle||'')}" placeholder="${esc(selPub.title)}"></label>
     <label>Override Social Description<textarea name="pubSeoDescription" maxlength="320" placeholder="${esc(selPub.summary||'')}">${esc(selPub.seoDescription||'')}</textarea></label>
     <label>Publication Sharing Card
      <select name="pubSeoImageMode">
       <option value="auto" ${selPub.seoImageMode!=='custom'?'selected':''}>Automatic (SEEDS Aubergine Article Card)</option>
       <option value="custom" ${selPub.seoImageMode==='custom'?'selected':''}>Custom 1200 × 630 Image</option>
      </select>
     </label>
     <label>Custom Image URL or Upload<input id="pubSeoImageInput" name="pubSeoImage" type="text" value="${esc(selPub.seoImage||'')}" placeholder="https://..."></label>
    </div>
    <div class="actions">
     <label>Upload Custom Publication Image (1200 × 630)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadOgArt(this,'pubSeoImageInput')"></label>
     <button class="pill outline">Save publication override</button>
    </div>
   </form>`:''}`}
  </div>

  <h3>Generated PNG Assets Gallery</h3>
  <div class="seoGalleryGrid">
   ${[['Homepage','/og/home.png'],['SEEDS','/og/seeds.png'],['About','/og/about.png'],['Board','/og/board.png'],['Council','/og/council.png'],['Editorial Team','/og/editorial.png'],['Music','/og/music.png'],['Gatherings','/og/gatherings.png']].map(([lbl,src])=>`<div class="seoGalleryItem"><img src="${src}" alt="${lbl} sharing card" loading="lazy"><span class="mono">${lbl} · 1200×630</span></div>`).join('')}
  </div>
 </div>`;
}

function homepageTab(){
 const hp={...SEEDS_DEFAULTS.HOMEPAGE,...(draft?.settings?.homepage||{})};
 const rn=typeof reginaNow==='function'?reginaNow():{date:today()};
 const pubGatherings=[...(draft?.gatherings||[])].filter(g=>!g.status||g.status==='published').sort((a,b)=>(a.date||'').localeCompare(b.date||''));
 const eligible=typeof eligibleEvents==='function'?eligibleEvents(draft):[];
 return `<form id="edit" oninput="touch()" onsubmit="event.preventDefault();applyEdit(true)">
  <div class="toolbar">
   <div><h3>Homepage Experience</h3><p>Manage the continuous editorial typography strip, horizontal music carousel and upcoming Regina gathering notice.</p></div>
   <div class="actions"><button type="button" class="pill outline" onclick="previewSite()">Preview homepage</button><button class="pill">Apply to draft</button></div>
  </div>

  <div class="groupBox"><legend>1. Continuous horizontal typography</legend>
   <label class="agree"><input type="checkbox" name="marqueeEnabled" ${hp.marqueeEnabled!==false?'checked':''}> Show scrolling typography strip below 1224 landing screen</label>
   <div class="fields">
    <label>Repeating statement (separate alternating phrases with •)<input name="marqueeText" required maxlength="220" value="${esc(hp.marqueeText)}"></label>
    <label>Movement speed
     <select name="marqueeSpeed">
      ${['Slow','Medium','Fast'].map(x=>`<option value="${x}" ${hp.marqueeSpeed===x?'selected':''}>${x}${x==='Slow'?' (42s editorial pace)':x==='Medium'?' (28s)':' (18s)'}</option>`).join('')}
     </select>
    </label>
    <label>Scroll direction
     <select name="marqueeDirection">
      ${['Right to left','Left to right'].map(x=>`<option value="${x}" ${hp.marqueeDirection===x?'selected':''}>${x}</option>`).join('')}
     </select>
    </label>
   </div>
  </div>

  <div class="groupBox"><legend>2. Horizontal music carousel</legend>
   <label class="agree"><input type="checkbox" name="carouselEnabled" ${hp.carouselEnabled!==false?'checked':''}> Enable curated horizontal music carousel (hidden automatically if no music releases exist)</label>
   <label class="agree"><input type="checkbox" name="carouselAuto" ${hp.carouselAuto!==false?'checked':''}> Advance automatically while active</label>
   <div class="fields">
    <label>Auto-advance interval (seconds, 2–30)<input type="number" name="carouselInterval" min="2" max="30" required value="${Number(hp.carouselInterval||5)}"></label>
   </div>
  </div>

  <div class="groupBox"><legend>3. Upcoming event announcement (1224 landing screen)</legend>
   <div class="importBox">
    <div class="mono">Regina timezone (America/Regina · ${esc(rn.date)})</div>
    <p>${eligible.length?`${eligible.length} published gathering${eligible.length===1?'':'s'} currently within ${Number(hp.eventWindowDays||30)} days: <strong>${eligible.map(e=>esc(e.title)+' ('+esc(e.date)+')').join(', ')}</strong>.`:`No published gatherings currently fall within ${Number(hp.eventWindowDays||30)} days in Regina time. Notice remains cleanly hidden.`}</p>
   </div>
   <label class="agree"><input type="checkbox" name="eventAnnouncementEnabled" ${hp.eventAnnouncementEnabled!==false?'checked':''}> Enable minimal single-line upcoming gathering notice on 1224 opening screen</label>
   <div class="fields">
    <label>Visibility window before event date (days, 1–365)<input type="number" name="eventWindowDays" min="1" max="365" required value="${Number(hp.eventWindowDays||30)}"></label>
    <label>Announcement prefix<input name="eventPrefix" required maxlength="30" value="${esc(hp.eventPrefix||'UPCOMING')}"></label>
    <label>Multiple upcoming events mode
     <select name="eventSelection">
      ${['Automatic','Rotate'].map(x=>`<option value="${x}" ${hp.eventSelection===x?'selected':''}>${x==='Automatic'?'Automatic (nearest eligible event)':'Rotate through eligible events'}</option>`).join('')}
     </select>
    </label>
    <label>Pinned homepage gathering override (optional)
     <select name="featuredEventId">
      <option value="" ${!hp.featuredEventId?'selected':''}>Automatic / Gatherings priority toggle</option>
      ${pubGatherings.map(g=>`<option value="${esc(g.id)}" ${hp.featuredEventId===g.id?'selected':''}>${esc(g.title)} · ${esc(g.date)}${g.featuredHomepage?' ★':''}</option>`).join('')}
     </select>
    </label>
   </div>
  </div>

  <div class="actions"><button type="button" class="pill outline" onclick="previewSite()">Preview homepage</button><button class="pill">Apply homepage settings</button></div>
  <p class="feedback" role="alert"></p>
 </form>`;
}
