
const $=x=>document.querySelector(x), all=x=>Array.from(document.querySelectorAll(x));
let timer,preview=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,raf,edition,settings,artId=0;
const sections=['music','gatherings','seeds','about'];
const tone=x=>['Milk','Orange','Plum','Lilac'].includes(x)?x:'Milk';
const mark=(file,alt='')=>`<img alt="${esc(alt)}" src="marks/${file}.svg">`;
const mailIcon='<svg width="19" height="15" viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><rect x="1" y="1" width="18" height="14" rx="2"/><path d="m2 3 8 6 8-6"/></svg>';
const ext=(u,t,cls='')=>https(u)?`<a class="${cls}" href="${esc(https(u))}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`:'';
const dt=(s,o={month:'long',day:'numeric',year:'numeric'})=>new Date(s+'T12:00:00Z').toLocaleDateString('en-CA',{...o,timeZone:'UTC'});
const month=s=>dt(s,{month:'long',year:'numeric'});
const time=s=>((+s.slice(0,2)%12)||12)+s.slice(2)+(+s.slice(0,2)<12?' am':' pm');
const sorted=k=>[...edition[k]].sort((a,b)=>b.date.localeCompare(a.date));
const route=()=>{
 if(typeof location==='undefined')return [''];
 if(location.hash.startsWith('#/'))return location.hash.slice(2).split('/');
 const p=(location.pathname||'').replace(/^\/+|\/+$/g,'');
 return p?p.split('/'):[''];
};
const isStudio=()=>route()[0]==='studio';
const toast=(msg)=>notify(msg);
function notify(msg){$('#notice').textContent=msg;$('#notice').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('#notice').classList.remove('show'),5100)}
function pop(html){$('#inside').innerHTML=html;$('#pop').showModal();$('#pop').scrollTop=0}
function setMotion(){
 document.body.classList.toggle('paused',!playing);
 for(const b of all('[data-motion]')){b.innerHTML=playing?'Ⅱ':'▷';b.title=b.ariaLabel=playing?'Pause motion':'Play motion'}
}
function pause(){playing=!playing;setMotion()}
function lines(type){
 let v='';
 for(let j=0;j<28;j++){
 if(type===1)v+=`<path d="M-30 ${20+j*6} Q30 ${220-j*10} 110 ${114+j} T260 ${j*8}"/>`;
 else v+=`<ellipse rx="${95-j*1.7}" ry="${39-j*.8}" cx="100" cy="100" transform="rotate(${j*3-60} 100 100)"/>`
 }
 return `<svg aria-hidden="true" class="lines" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width=".55">${v}</svg>`
}
function heading(k,title,url,label,short){
 return `<div class="heading"><div><div class="mono over">${k}</div><${short?'h2':'h1'}>${title}</${short?'h2':'h1'}></div>${short?`<a class="pill outline" href="#/${url}">${label}</a>`:''}</div>`
}
function search(k,placeholder){
 return `<div class="search"><input aria-label="${placeholder}" type="search" placeholder="${placeholder}" oninput="filterItems()"><select aria-label="Filter" onchange="filterItems()"><option value="">${k==='music'?'All formats':'All years'}</option>${[...new Set(sorted(k).map(x=>k==='music'?x.type:x.date.slice(0,4)))].map(t=>`<option>${esc(t)}</option>`).join('')}</select></div><p id="noResults" hidden>No matches. Try a different title or filter.</p>`
}
function filterItems(){
 let count=0;for(const el of all('[data-find]')){
 el.hidden=!el.dataset.find.toLowerCase().includes($('.search input').value.toLowerCase().trim())||!!$('.search select').value&&el.dataset.kind!==$('.search select').value;
 if(!el.hidden)count++
 }
 $('#noResults').hidden=count>0
}
function artURL(x){return https(x.cover)||(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,40000}$/.test(x.picture||'')?x.picture:'')}
function cover(x){
 const url=artURL(x);
 return `<div class="cover emptyArt"><div class="mono">Artwork pending</div>${url?`<img class="custom" alt="${esc(x.title)} cover" src="${esc(url)}" onerror="this.remove()" loading="lazy">`:''}</div>`
}
function music(short){
 const a=sorted('music');
 return `<section class="pad Milk">${heading('From our fellowship',short?'The recordings.':'Music.','music','All releases',short)}
 ${!a.length?'<p>Our next recording will appear here.</p>':short?'':search('music','Search releases or artists')}
 <div class="grid">${a.slice(0,short?3:a.length).map(x=>`<a class="album reveal" href="#/music/${x.id}" data-find="${esc(x.title+' '+x.artist+' '+x.note)}" data-kind="${esc(x.type)}">${cover(x)}<h3>${esc(x.title)}</h3><div>${esc(x.artist)}</div></a>`).join('')}</div></section>`
}
function release(x){
 return `<section class="pad Milk split detail">${cover(x)}<div><a class="under mono" href="#/music">All music</a><h1>${esc(x.title)}</h1><p>${esc(x.artist)}</p><p>${esc(x.note)}</p><p class="mono">${dt(x.date)} &nbsp; / &nbsp; ${esc(x.type)}</p><div class="actions">${ext(x.url,'Listen on '+(x.platform||'streaming service'),'pill')}${ext(x.video,'Watch video','pill outline')}</div></div></section>`
}
function gatherings(short){
 const pub=sorted('gatherings').filter(x=>!x.status||x.status==='published'),nowD=reginaNow().date;
 const upcoming=pub.filter(x=>(x.endDate||x.date)>=nowD).reverse(),past=pub.filter(x=>(x.endDate||x.date)<nowD);
 function card(x,old=false){return `<div class="event split reveal"><a class="poster ${tone(x.tone)}" href="#/gatherings/${esc(x.id)}">${lines(2)}<span>${esc(x.title)}</span><small class="mono">${esc(x.subtitle)}</small></a><div><div class="mono">${old?'Past gathering':dt(x.date,{weekday:'long'})}</div><h3><a href="#/gatherings/${esc(x.id)}">${dt(x.date)}</a></h3><p>${esc(time(x.time))} · Regina time<br>${esc(x.venue)}</p><p>${esc(x.note)}</p>${old?'':`<div class="actions">${ext(x.url,'Register','pill')}<button class="pill outline" onclick="calendar('${x.id}')">Add to calendar</button>${ext('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.venue),'Map','under')}</div>`}</div></div>`}
 return `<section class="pad Plum">${heading('In person','Gatherings.','gatherings','All dates',short)}
 ${upcoming.length?upcoming.slice(0,short?1:upcoming.length).map(x=>card(x)).join(''):'<p class="lead">Join us in Regina. We’ll share our next date here and in SEEDS.</p><a class="under" href="#/subscribe">Get the monthly letter</a>'}
 ${!short&&past.length?'<h2>Past gatherings.</h2>'+past.map(x=>card(x,true)).join(''):''}</section>`
}
function gatheringDetail(x){
 const past=(x.endDate||x.date)<reginaNow().date;
 return `<section class="pad Plum detail split"><div class="poster ${tone(x.tone)}">${lines(2)}<span>${esc(x.title)}</span><small class="mono">${esc(x.subtitle)}</small></div><div><a class="under mono" href="#/gatherings">All gatherings</a><h1>${esc(x.title)}</h1>${x.subtitle?`<p class="lead">${esc(x.subtitle)}</p>`:''}<p class="mono">${dt(x.date,{weekday:'long'})} · ${dt(x.date)}${x.endDate&&x.endDate!==x.date?' – '+dt(x.endDate):''} · ${esc(time(x.time))} Regina time</p><p>${esc(x.venue)}</p>${x.note?`<p class="plain">${esc(x.note)}</p>`:''}${past?'<p class="mono">This gathering has concluded.</p>':`<div class="actions">${ext(x.url,'Register','pill')}<button class="pill outline" onclick="calendar('${x.id}')">Add to calendar</button>${ext('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.venue),'Map','under')}</div>`}</div></section>`
}
function calendar(id){
 const x=edition.gatherings.find(v=>v.id===id);
 const clean=s=>s.replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/[\r\n]+/g,'\\n');
 const utc=d=>d.toISOString().replaceAll('-','').replaceAll(':','').slice(0,15)+'Z';
 saveFile(id+'.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rebirth Worship//EN','BEGIN:VEVENT','UID:'+id+'@rebirth.worship','DTSTAMP:'+utc(new Date()),'DTSTART:'+utc(new Date(x.date+'T'+x.time+':00-06:00')),'SUMMARY:'+clean(x.title),'LOCATION:'+clean(x.venue),'DESCRIPTION:'+clean(x.note||''),'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')
}
function allSeeds(){
 const map=new Map();
 for(const x of (edition?.seeds||[]))map.set(x.id,x);
 if(typeof seedsIssues!=='undefined'){
  for(const x of seedsIssues)if(!preview&&(x.status==='published'||!x.status))map.set(x.id,x);
 }
 return [...map.values()].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(Number(b.issueNumber||0)-Number(a.issueNumber||0)));
}
function issueRow(x){
 const authorName=x.contributor?.name||x.author||'Rebirth Worship';
 const mins=Math.max(1,Math.round(String(x.article?.html||x.html||'').replace(/<[^>]*>/g,'').trim().split(/\s+/).filter(Boolean).length/205));
 const num=x.issueNumber?`Issue #${x.issueNumber} · `:'';
 return `<a data-find="${esc([x.title,x.subtitle,authorName,x.reference,x.summary,month(x.date),x.issueNumber?('issue '+x.issueNumber):''].join(' '))}" data-kind="${(x.date||'').slice(0,4)}" href="#/seeds/${esc(x.id)}" class="issue reveal"><div class="mono">${num}${month(x.date)}</div><div><h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p><span>${esc(authorName)} · ${mins} min read</span></div><span class="mono">${esc(x.reference||'')}</span></a>`
}
function seeds(short){
 const a=allSeeds(),x=a[0];
 const authorName=x?(x.contributor?.name||x.author||'Rebirth Worship'):'';
 return `<section class="pad seedIntro Plum"><div class="seedHead">${mast()}<div><p>${esc(settings.news)}</p><div class="actions"><a href="#/subscribe" class="pill">${mailIcon} Subscribe</a><a href="#/editorial-team" class="pill outline">Editorial team</a></div></div></div>
 ${x?`<a href="#/seeds/${esc(x.id)}" class="feature ${tone(x.tone)} reveal"><div>${x.cover&&safeImage(x.cover)?`<img class="featureCoverImg" src="${esc(safeImage(x.cover))}" alt="${esc(x.title)}">`:lines(2)}</div><div><div class="mono">${x.issueNumber?`Issue #${x.issueNumber} &nbsp; / &nbsp; `:''}${month(x.date)}${x.reference?' &nbsp; / &nbsp; '+esc(x.reference):''}</div><${short?'h2':'h1'}>${esc(x.title)}</${short?'h2':'h1'}><p>${esc(x.summary)}</p><span class="under">Read Issue · ${esc(authorName)}</span></div></a>`:''}
 ${short?'<a class="under more" href="#/seeds">Browse SEEDS</a>':''}</section>
 ${short||!a.length?'':`<section class="pad Milk"><h2>The archive.</h2>${`<div class="search"><input aria-label="Search by title, writer or passage" type="search" placeholder="Search by title, writer or passage" oninput="filterItems()"><select aria-label="Filter" onchange="filterItems()"><option value="">All years</option>${[...new Set(a.map(x=>(x.date||'').slice(0,4)).filter(Boolean))].map(t=>`<option>${esc(t)}</option>`).join('')}</select></div><p id="noResults" hidden>No matches. Try a different title or filter.</p>`}${a.map(issueRow).join('')}</section>`}`
}
function read(x,sample=false){
 if(!sample&&typeof SEEDS_DB!=='undefined'&&x?.id)setTimeout(()=>SEEDS_DB.recordView(x.id),400);
 const cfg=(typeof seedsConfig!=='undefined'?seedsConfig:null)||{};
 const headings=cfg.headings||{};
 const rawHtml=x.article?.html||x.html||'';
 const txt=letterMarkup(rawHtml);
 const wordCount=txt.replace(/<[^>]*>/g,' ').trim().split(/\s+/).filter(Boolean).length;
 const minutes=Math.max(1,Math.round(wordCount/205));
 const arr=allSeeds(),idx=arr.findIndex(v=>v.id===x.id);
 const prevIssue=idx>0?arr[idx-1]:null;
 const nextIssue=idx>=0&&idx+1<arr.length?arr[idx+1]:null;
 const related=arr.filter(v=>v.id!==x.id).slice(0,2);
 const contrib=x.contributor&&x.contributor.name?x.contributor:{name:x.author||'Rebirth Worship',photo:'',bio:'',contact:'',socialLinks:[]};
 const contribSlug=contrib.profileId||slug(contrib.name);
 const edT=x.editorTable||{};
 const onR=x.onRepeat||{};
 const vC=x.verseCarrying||{};
 const credits=Array.isArray(x.editorialCredits)?x.editorialCredits:[];
 const hidden=new Set(Array.isArray(x.hiddenSections)?x.hiddenSections:[]);
 const order=Array.isArray(x.sectionOrder)&&x.sectionOrder.length?x.sectionOrder:['masthead','header','editorTable','article','onRepeat','verseCarrying','contributor','credits','footer'];
 const issueMast=(x.masthead==='Old English'||x.masthead==='Varsity')?mast(x.masthead):mast();
 const coverImg=safeImage(x.cover);

 const sectionBlocks={
  masthead:()=>hidden.has('masthead')?'':`<div class="readMastTop ${tone(x.tone)}"><a href="#/seeds">${issueMast}</a></div>`,
  header:()=>hidden.has('header')?'':`<div class="readHead ${tone(x.tone)}">
   <div class="mono">${x.issueNumber?`Issue #${esc(x.issueNumber)} &nbsp; / &nbsp; `:''}${month(x.date)}${x.reference?' &nbsp; / &nbsp; '+esc(x.reference):''}</div>
   <h1>${esc(x.title)}</h1>
   ${x.subtitle?`<p class="readSubtitle">${esc(x.subtitle)}</p>`:''}
   <div class="readByline">By <a class="under" href="#/contributor/${encodeURIComponent(contribSlug)}">${esc(contrib.name)}</a> &nbsp; · &nbsp; ${minutes} min read (${wordCount.toLocaleString()} words)</div>
   ${coverImg?`<figure class="readCoverWrap"><img src="${esc(coverImg)}" alt="${esc(x.title)} cover"></figure>`:''}
  </div>`,
  editorTable:()=>(hidden.has('editorTable')||!edT.enabled||!edT.name)?'':`<section class="editorTableBlock" aria-label="From the Editor’s Table">
   <div class="mono">${esc(headings.editorTable||"From the Editor’s Table")}</div>
   <div class="editorTableGrid">
    ${edT.photo?`<div class="editorPortrait">${typeof portraitImg==='function'?portraitImg({name:edT.name,photo:edT.photo}):`<img src="${esc(safeImage(edT.photo))}" alt="${esc(edT.name)}">`}</div>`:''}
    <div>
     ${edT.editorialTitle?`<h2>${esc(edT.editorialTitle)}</h2>`:''}
     <div class="editorMessage">${sanitizeInlineHtml(edT.messageHtml||'')}</div>
     <div class="editorMeta">
      <strong>${esc(edT.signature||edT.name)}</strong>
      ${edT.designation?`<span>${esc(edT.designation)}</span>`:''}
      ${edT.date?`<span class="mono">${dt(edT.date)}</span>`:''}
      ${edT.email||edT.phone?`<div class="editorContact">${edT.email?`<a class="under" href="mailto:${encodeURIComponent(edT.email)}">${esc(edT.email)}</a>`:''} ${edT.phone?`<span>${esc(edT.phone)}</span>`:''}</div>`:''}
     </div>
    </div>
   </div>
  </section>`,
  article:()=>hidden.has('article')?'':`<div class="prose seedsPrincipal">
   ${txt}
   ${x.article?.referencesHtml?`<div class="articleRefs"><div class="mono">References &amp; Notes</div>${sanitizeInlineHtml(x.article.referencesHtml)}</div>`:''}
   ${(x.customSections||[]).filter(cs=>cs.enabled&&cs.html).map(cs=>`<section class="customReadSection"><h2>${esc(cs.title)}</h2>${sanitizeInlineHtml(cs.html)}</section>`).join('')}
   <div class="endMark">${mark('Symbol')}</div>
  </div>`,
  onRepeat:()=>(hidden.has('onRepeat')||!onR.enabled||(!onR.songTitle&&!onR.commentary))?'':`<section class="onRepeatBlock">
   <div class="mono">${esc(headings.onRepeat||'On Repeat')}</div>
   <div class="onRepeatCard">
    <div class="cover ${onR.cover?'':'Plum'}">${onR.cover?`<img class="custom" src="${esc(safeImage(onR.cover))}" alt="${esc(onR.songTitle)} cover" loading="lazy">`:lines(2)}</div>
    <div>
     <h2>${esc(onR.songTitle||'Featured Song')}</h2>
     ${onR.artist?`<div class="onRepeatArtist">${esc(onR.artist)}</div>`:''}
     ${onR.commentary?`<p class="plain">${esc(onR.commentary)}</p>`:''}
     <div class="actions">
      ${ext(onR.spotify,'Spotify','pill')}
      ${ext(onR.apple,'Apple Music','pill outline')}
      ${ext(onR.youtube,'YouTube','pill outline')}
      ${ext(onR.other,'Listen','pill outline')}
     </div>
    </div>
   </div>
  </section>`,
  verseCarrying:()=>(hidden.has('verseCarrying')||!vC.enabled||(!vC.text&&!vC.reference))?'':`<section class="verseCarryingBlock">
   <div class="mono">${esc(headings.verseCarrying||"A Verse I’m Carrying")}</div>
   <blockquote>“${esc(vC.text)}”</blockquote>
   <div class="verseMeta"><strong>${esc(vC.reference)}</strong>${vC.translation?` · ${esc(vC.translation)}`:''}</div>
   ${vC.commentary?`<p class="plain verseComment">${esc(vC.commentary)}</p>`:''}
  </section>`,
  contributor:()=>hidden.has('contributor')?'':`<section class="contribBioBlock">
   <div class="mono">${esc(headings.contributor||'About the contributor')}</div>
   <div class="contribCard">
    <a href="#/contributor/${encodeURIComponent(contribSlug)}" class="contribPhoto">${typeof portraitImg==='function'?portraitImg({name:contrib.name,photo:contrib.photo}):''}</a>
    <div>
     <h3><a href="#/contributor/${encodeURIComponent(contribSlug)}">${esc(contrib.name)}</a></h3>
     ${contrib.bio?`<p class="plain">${esc(contrib.bio)}</p>`:''}
     <div class="actions">
      ${(contrib.socialLinks||[]).filter(l=>https(l.url)).map(l=>ext(l.url,l.label||'Profile','under')).join('')}
      <a class="under" href="#/contributor/${encodeURIComponent(contribSlug)}">All contributions ↗</a>
     </div>
    </div>
   </div>
  </section>`,
  credits:()=>(hidden.has('credits')||!credits.length)?'':`<section class="creditsBlock">
   <div class="mono">${esc(headings.credits||'Editorial credits')}</div>
   <div class="creditsGrid">${credits.map(c=>`<div class="creditItem"><a href="#/people/${encodeURIComponent(c.profileId)}"><strong>${esc(c.name)}</strong></a><span>${esc(c.role)}</span></div>`).join('')}</div>
   <div class="mono"><a class="under" href="#/editorial-team">Meet the Editorial Team ↗</a></div>
  </section>`,
  footer:()=>hidden.has('footer')||sample?'':`<div class="readFootActions">
   <div class="actions">
    <a href="#/seeds" class="under">All issues</a>
    <button type="button" class="under" onclick="copyLink()">Copy permanent link</button>
    <button type="button" class="under" onclick="downloadIssueHtml('${esc(x.id)}')">Download HTML</button>
    <button type="button" class="pill outline" onclick="window.print()">Download PDF / Print</button>
   </div>
   ${prevIssue||nextIssue?`<nav class="issuePrevNext" aria-label="Edition navigation">
    <div>${prevIssue?`<span class="mono">Newer issue</span><a class="under" href="#/seeds/${esc(prevIssue.id)}">← ${esc(prevIssue.title)}</a>`:''}</div>
    <div>${nextIssue?`<span class="mono">Previous issue</span><a class="under" href="#/seeds/${esc(nextIssue.id)}">${esc(nextIssue.title)} →</a>`:''}</div>
   </nav>`:''}
  </div>`
 };

 const inside=order.map(k=>sectionBlocks[k]?sectionBlocks[k]():'').join('');
 return `${sample?'':'<div id="readProgress" class="readProgress" aria-hidden="true"><span></span></div>'}<article class="Milk seedsEdition">${inside}</article>${!sample?`<section class="pad Plum readInvite"><div class="split"><div>${mast()}<h3>Receive SEEDS every month.</h3></div><div><p>${esc(settings.news)}</p><div class="actions"><a class="pill" href="#/subscribe">${mailIcon} Subscribe</a><a class="pill outline" href="#/seeds">Browse archive</a></div></div></div>${related.length?`<div class="relatedBlock"><div class="mono">${esc(headings.archive||'Previous & related editions')}</div>${related.map(r=>issueRow(r)).join('')}</div>`:''}</section>`:''}`
}
function downloadIssueHtml(id){
 const x=allSeeds().find(v=>v.id===id);if(!x)return;
 saveFile((x.id||'SEEDS')+'.html',letterFile({...x,author:x.contributor?.name||x.author,html:x.article?.html||x.html}));
}
async function copyLink(){try{await navigator.clipboard.writeText(location.href);notify('Link copied.')}catch{prompt('Copy the link',location.href)}}
function about(short){
 return `<section class="pad split Orange story"><div>${mark('3-We-that-are-born-of-God-White','We that are born of God')}</div><div><div class="mono">${esc(settings.eyebrow)} &nbsp; / &nbsp; Regina, SK</div><${short?'h2':'h1'}>About us.</${short?'h2':'h1'}><p class="lead">${esc(settings.intro)}</p>${short?'<a href="#/about" class="under">About Rebirth</a>':`<p class="plain">${esc(settings.about)}</p><a class="pill" href="#/connect">Get in touch</a>`}</div></section>`
}
function contact(){
 return `<section class="pad Milk"><div class="mono">Contact · Regina, SK</div><h1>Get in touch.</h1><p class="lead">For invitations, questions about a gathering or a note to the SEEDS editors, write to us.</p><a class="under" href="mailto:${encodeURIComponent(settings.email).replace('%40','@')}">${esc(settings.email)}</a><div class="actions">${ext(settings.social,settings.socialLabel,'pill outline')}<a class="pill" href="#/subscribe">SEEDS</a></div></section>`
}
function subscribe(){
 const canSend=!demo&&!preview&&MAIL&&ready;
 return `<section class="pad subscribe Plum split"><div>${mast()}<p class="lead">${esc(settings.news)}</p><a class="under" href="#/seeds">Read the archive</a></div>
 <div><h1>In your inbox.</h1>${canSend?`<form action="${esc(CONFIG.newsletter)}" method="post" target="_blank" rel="noopener noreferrer"><input type="hidden" name="action" value="subscribe"><label>Full name (optional)<input type="text" name="name" autocomplete="name" maxlength="120" placeholder="Your name"></label><label>Email address<input type="email" name="email" autocomplete="email" required maxlength="180" placeholder="you@example.com"></label><label class="trap" aria-hidden="true">Leave blank<input name="website" tabindex="-1" autocomplete="off"></label><label class="agree"><input type="checkbox" name="consent" value="yes" required>Yes, send me SEEDS by Rebirth Worship each month. I can unsubscribe at any time.</label><button class="pill">${mailIcon} Request confirmation</button><p>Google will open a receipt in a new tab. Confirm your address from the email to join.</p></form>`:`<p>${demo||preview?'Preview only. Email signup opens once the mailing service is connected.':'Subscriptions are paused. You can still read our letters online.'}</p><a class="pill" href="#/connect">Contact Rebirth</a>`}<p><a class="under" href="#/privacy">How we handle your email</a></p></div></section>`
}
function privacy(){return `<section class="pad Milk"><div class="prose"><h1>Privacy.</h1><p>Rebirth Worship uses your email address to confirm your request and send SEEDS. A private Google Sheet stores your address, confirmation dates, subscription status and a delivery record. Our mailing script runs on Google Apps Script. We send letters individually and use no tracking pixels.</p><p>Use the unsubscribe link in any issue to stop delivery. We retain a record to prevent repeat sends. To request a correction or deletion, <a href="#/connect">write to us</a>. A signup request alone does not add you to our active list.</p><p>Our site uses Firebase for hosting, published content and the editor’s Google session. Listening links and maps open other services with their own privacy practices.</p></div></section>`}
const pages={
 music,gatherings,seeds,about,subscribe,connect:contact,privacy,identity,mission:valuesPage,
 council:()=>typeof teamPage==='function'?teamPage():legacyTeamPage(),
 board:()=>typeof boardPage==='function'?boardPage():'<section class="pad Milk"><h1>Board of Directors</h1></section>',
 'editorial-team':()=>typeof editorialTeamPage==='function'?editorialTeamPage():'<section class="pad Milk"><h1>Editorial team</h1></section>',
 watch:watchPage
};


function render(){
 stopCarousel();stopEventRotation();
 let [k,id]=route();const enter=k==='latest';k=enter?'':k||'';$('#stream')?.remove();
 if(!isStudio()&&k==='main')k='';
 if(k==='studio')preview=false;
 edition=preview&&draft?draft:live;settings=edition.settings;
 const studio=k==='studio',publisher=(k==='seeds'&&id==='publisher');
 $('body').className=(settings.theme==='Dusk'?'dusk ':'')+(studio?'studio ':'')+(publisher?'publisherMode':'');
 $('#banner').innerHTML=preview?'<div class="review">Draft preview <a class="under" href="#/studio">Back to Studio</a></div>':settings.announcement&&!studio&&!publisher?'<div class="review">'+esc(settings.announcement)+'</div>':'';
 navigation(k);
 document.body.style.setProperty('--banner',$('#banner').offsetHeight+'px');
 if($('#pop').open)$('#pop').close();
 const missing='<section class="pad Milk"><h1>Page not found.</h1><a href="#/" class="under">Back to Rebirth</a></section>';
  let html=missing,pageTitle=settings.labels[k]||(k?k[0].toUpperCase()+k.slice(1):''),matchedObj=null;
  if(studio){html=studioPage();pageTitle='Studio'}
  else if(!k){html=home()}
  else if(k==='seeds'&&id==='publisher'){html=typeof publisherPage==='function'?publisherPage():missing;pageTitle='SEEDS Publisher'}
  else if(k==='seeds'&&id==='submit'){html=typeof submitPortalPage==='function'?submitPortalPage(route()[2]||''):missing;pageTitle='Write for SEEDS'}
  else if(k==='group'&&id){html=typeof groupPage==='function'?groupPage(id):missing;pageTitle='Leadership'}
  else if(k==='people'&&id){html=typeof profilePage==='function'?profilePage(id):missing;pageTitle='Profile'}
  else if(k==='contributor'&&id){html=typeof contributorPage==='function'?contributorPage(id):missing;pageTitle='Contributor'}
  else if(id){
   const obj=k==='music'?edition.music.find(x=>x.id===id):k==='seeds'?allSeeds().find(x=>x.id===id):k==='gatherings'?edition.gatherings.find(x=>x.id===id&&(!x.status||x.status==='published')):null;
   if(obj){matchedObj=obj;html=k==='music'?release(obj):k==='seeds'?read(obj):gatheringDetail(obj);pageTitle=obj.seoTitle||obj.title}
  }else if(Object.hasOwn(pages,k)){
   html=pages[k](false);
  }
  syncClientSeo(k,id,matchedObj,pageTitle);
  $('main').innerHTML=html;
  setMotion();cancelAnimationFrame(raf);
  if(!k)startEventRotation();
  if(!studio&&!publisher&&playing){
  const obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}}),{threshold:.03});
  all('.reveal,.heading').forEach(el=>{el.classList.add('waiting');obs.observe(el)})
  }
  window.scrollTo({top:0,behavior:'instant'});$('main').focus({preventScroll:true});if(enter){history.replaceState(null,'','#/');explore()}
}

function syncClientSeo(k,id,obj,fallbackTitle){
 const def=SEEDS_DEFAULTS.SEO;
 const seo={...def,...(settings.seo||{})};
 const base=((typeof location!=='undefined'&&/^https:/i.test(location.protocol)&&!/^(localhost|127\.0\.0\.1)/i.test(location.hostname))?location.origin:(seo.siteUrl||def.siteUrl)).replace(/\/+$/,'');
 let title=fallbackTitle?(fallbackTitle+' | '+seo.siteName):seo.homeTitle;
 let desc=seo.homeDescription;
 let img=seo.defaultImageMode==='custom'&&seo.defaultImage?base+'/og/custom-default.png':base+'/og/home.png';
 let canon=base+'/';
 if(!k){title=seo.homeTitle;desc=seo.homeDescription;canon=base+'/'}
 else if(k==='seeds'&&!id){title=seo.seedsTitle;desc=seo.seedsDescription;img=base+'/og/seeds.png';canon=base+'/seeds'}
 else if(k==='seeds'&&id&&obj){title=(obj.seoTitle||obj.title)+' | SEEDS by Rebirth Worship';desc=obj.seoDescription||obj.summary||seo.seedsDescription;img=base+'/og/seeds-'+encodeURIComponent(obj.id)+'.png';canon=base+'/seeds/'+encodeURIComponent(obj.id)}
 else if(k==='music'&&!id){title=seo.musicTitle;desc=seo.musicDescription;img=base+'/og/music.png';canon=base+'/music'}
 else if(k==='music'&&id&&obj){title=obj.title+' — '+(obj.artist||'Rebirth Worship')+' | Rebirth Worship';desc=obj.note||seo.musicDescription;img=base+'/og/music-'+encodeURIComponent(obj.id)+'.png';canon=base+'/music/'+encodeURIComponent(obj.id)}
 else if(k==='gatherings'&&!id){title=seo.gatheringsTitle;desc=seo.gatheringsDescription;img=base+'/og/gatherings.png';canon=base+'/gatherings'}
 else if(k==='gatherings'&&id&&obj){title=obj.title+' | Gatherings — Rebirth Worship';desc=obj.note||seo.gatheringsDescription;img=base+'/og/gatherings-'+encodeURIComponent(obj.id)+'.png';canon=base+'/gatherings/'+encodeURIComponent(obj.id)}
 else if(k==='about'){title=seo.aboutTitle;desc=seo.aboutDescription;img=base+'/og/about.png';canon=base+'/about'}
 else if(k==='board'){title=seo.boardTitle;desc=seo.boardDescription;img=base+'/og/board.png';canon=base+'/board'}
 else if(k==='council'){title=seo.councilTitle;desc=seo.councilDescription;img=base+'/og/council.png';canon=base+'/council'}
 else if(k==='editorial-team'){title=seo.editorialTitle;desc=seo.editorialDescription;img=base+'/og/editorial.png';canon=base+'/editorial-team'}
 else if(k&&k!=='studio'){canon=base+'/'+encodeURIComponent(k)+(id?'/'+encodeURIComponent(id):'')}
 document.title=title;
 const setMeta=(sel,val)=>{const el=$(sel);if(el)el.setAttribute('content',val)};
 setMeta('meta[name="description"]',desc);
 setMeta('meta[property="og:title"]',title);
 setMeta('meta[property="og:description"]',desc);
 setMeta('meta[property="og:url"]',canon);
 setMeta('meta[property="og:image"]',img);
 setMeta('meta[name="twitter:title"]',title);
 setMeta('meta[name="twitter:description"]',desc);
 setMeta('meta[name="twitter:image"]',img);
 const can=$('link[rel="canonical"]');if(can)can.setAttribute('href',canon);
}

let eventRotateIdx=0,eventRotateTimer=null,lastReginaDate='',carouselTimer=null,marqueePaused=false;
function homepageConfig(){
 const def=typeof SEEDS_DEFAULTS!=='undefined'&&SEEDS_DEFAULTS.HOMEPAGE?SEEDS_DEFAULTS.HOMEPAGE:{marqueeEnabled:true,marqueeText:'We that are born of God • Rebirth Worship',marqueeSpeed:'Slow',marqueeDirection:'Right to left',carouselEnabled:true,carouselAuto:true,carouselInterval:5,eventAnnouncementEnabled:true,eventWindowDays:30,eventPrefix:'UPCOMING',eventSelection:'Automatic',featuredEventId:''};
 return {...def,...(settings?.homepage||{})};
}
function reginaNow(){
 try{
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Regina',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date());
  const g=t=>parts.find(p=>p.type===t)?.value||'00';
  return {date:`${g('year')}-${g('month')}-${g('day')}`,hhmm:`${g('hour')}:${g('minute')}`};
 }catch{return {date:today(),hhmm:'12:00'}}
}
function eligibleEvents(srcEdition){
 const ed=srcEdition||(typeof edition!=='undefined'?edition:null);
 const cfg=typeof SEEDS_DEFAULTS!=='undefined'&&SEEDS_DEFAULTS.HOMEPAGE?{...SEEDS_DEFAULTS.HOMEPAGE,...(ed?.settings?.homepage||settings?.homepage||{})}:homepageConfig();
 if(cfg.eventAnnouncementEnabled===false)return [];
 const list=Array.isArray(ed?.gatherings)?ed.gatherings:[];
 const now=reginaNow(),winDays=Math.max(1,Number(cfg.eventWindowDays||30));
 const nowMs=Date.parse(now.date+'T00:00:00Z');
 return list.filter(x=>{
  if(!x||!x.id||!x.date)return false;
  if(x.status&&x.status!=='published')return false;
  const endD=x.endDate&&/^\d{4}-\d\d-\d\d$/.test(x.endDate)?x.endDate:x.date;
  if(now.date>endD)return false;
  if(now.date===endD&&x.endTime&&/^\d\d:\d\d$/.test(x.endTime)&&now.hhmm>x.endTime)return false;
  const startMs=Date.parse(x.date+'T00:00:00Z');
  const daysUntil=Math.round((startMs-nowMs)/86400000);
  return daysUntil<=winDays;
 }).sort((a,b)=>a.date.localeCompare(b.date)||String(a.time||'').localeCompare(String(b.time||'')));
}
function pickedHomepageEvent(){
 const hp=homepageConfig(),allEl=eligibleEvents();
 if(!allEl.length)return null;
 if(hp.featuredEventId){
  const explicit=allEl.find(x=>x.id===hp.featuredEventId);
  if(explicit)return explicit;
 }
 const featured=allEl.filter(x=>x.featuredHomepage);
 const pool=featured.length?featured:allEl;
 if(hp.eventSelection==='Rotate'&&pool.length>1){
  return pool[eventRotateIdx%pool.length];
 }
 return pool[0];
}
function announcementMarkup(){
 const ev=pickedHomepageEvent();
 if(!ev)return '';
 const hp=homepageConfig(),prefix=(hp.eventPrefix||'UPCOMING').trim()||'UPCOMING';
 const label=ev.subtitle?`${ev.title} — ${ev.subtitle}`:ev.title;
 return `<a class="upNotice" href="#/gatherings/${esc(ev.id)}" aria-label="${esc(prefix)}: ${esc(label)}, ${esc(dt(ev.date))}"><strong class="upPrefix">${esc(prefix)}:</strong> <span class="upBody">${esc(label)} · ${esc(dt(ev.date))}</span> <span class="upArrow" aria-hidden="true">↗</span></a>`;
}
function syncEventNotice(){
 const slot=$('#homeEventSlot');
 if(slot)slot.innerHTML=announcementMarkup();
}
function stopEventRotation(){clearInterval(eventRotateTimer);eventRotateTimer=null}
function startEventRotation(){
 stopEventRotation();
 const hp=homepageConfig();
 if(hp.eventSelection==='Rotate'&&eligibleEvents().length>1){
  eventRotateTimer=setInterval(()=>{eventRotateIdx++;syncEventNotice()},6500);
 }
}
const palette=[
 ['Orange','#ff682e','#180817'],['Milk','#fcf3e4','#2f1827'],['Aubergine','#2f1827','#fcf3e4'],
 ['Lilac','#e6d4ff','#180817'],['Ink','#180817','#ff682e'],['Clay','#a13b16','#fcf3e4']
];
let previous=-1;
try{previous=Number(localStorage.getItem('rw-last')??-1)}catch{}
let choice=(previous+1+Math.floor(Math.random()*(previous<0?6:5)))%6;
function paint(i){
 choice=i;
 const [name,bg,fg]=palette[i];
 document.documentElement.style.setProperty('--ground',bg);
 document.documentElement.style.setProperty('--type',fg);
 if($('meta[name="theme-color"]'))$('meta[name="theme-color"]').content=bg;
 all('.chips button').forEach((el,n)=>el.setAttribute('aria-pressed',n===i));
 try{localStorage.setItem('rw-last',i)}catch{}
}
function home(){
 lastReginaDate=reginaNow().date;
 const notice=announcementMarkup();
 return `<section class="opening">
 <a href="#/latest" class="numerals" title="Explore the latest" aria-label="1224. Explore the latest" onclick="event.preventDefault();explore()">${art.number}</a>
 <div id="homeEventSlot" class="homeEventSlot">${notice}</div>
 <div class="baseline"><a href="#/about" class="passage">${esc(settings.headline)}</a>
 <h1>${esc(settings.tagline)}</h1>
 <div class="chips" aria-label="Colour themes">${palette.map(([name,bg],i)=>`<button aria-label="${name}" title="${name}" aria-pressed="${i===choice}" onclick="paint(${i})" style="--chip:${bg}"></button>`).join('')}</div></div></section>`
}
function mast(override){const m=override||settings?.masthead||'Varsity';return `<div class="seedmark" role="img" aria-label="SEEDS by Rebirth Worship">${m==='Old English'?art.english:art.varsity}<div>by ${art.by}</div></div>`}
function navigation(k){
 $("main").inert=false;$("footer").inert=false;
 const root=!k;
 document.body.classList.toggle('front',root);
 document.body.classList.toggle('journal',['seeds','subscribe'].includes(k));
 let pinned=palette.findIndex(v=>v[0]===settings.theme);
 if(root)paint(pinned<0?choice:pinned);
 const hasPubGatherings=edition.gatherings.some(x=>!x.status||x.status==='published');
 const links=settings.nav.filter(n=>!settings.hidden.includes(n)&&(n==='gatherings'?hasPubGatherings:n==='music'?edition.music.length:true)).map(n=>[n,settings.labels[n]]);
 const customGroups=typeof peopleGroups!=='undefined'?peopleGroups.filter(g=>!g.isBuiltIn&&g.isPublic).map(g=>['group/'+g.id,g.name]):[];
 const menu=[['','Home'],['latest','Latest'],...links,...(videoInfo()?[['watch','YouTube']]:[]),['board','Board of Directors'],['council','Council'],['editorial-team','Editorial team'],...customGroups,['mission','Mission & Vision'],['identity','Visual identity'],['connect','Contact']];
 $('header').className='top';
 $('header').innerHTML=`<a class="signature" href="#/" aria-label="Rebirth Worship home">${art.logo}</a>
 <span class="place">Regina, SK &nbsp; / &nbsp; <time></time></span>
 <div class="switches"><a href="#/seeds">SEEDS ↗︎</a><button id="burger" onclick="toggleNav()" aria-expanded="false" aria-controls="panel">Menu <i></i></button></div>
 <nav id="panel" hidden>${menu.map(([n,t])=>`<a href="#/${n}" ${k===n?'aria-current="page"':''}>${esc(t)} <span>↗</span></a>`).join('')}<div class="minor"><a href="#/studio">Studio</a><a href="#/seeds/publisher">Publisher</a><a href="#/privacy">Privacy</a></div></nav>`;
 clock();
 $('footer').innerHTML=`<a class="signature" href="#/">${art.logo}</a><a href="#/board">Board</a><a href="#/council">Council</a><a href="#/editorial-team">Editorial</a><a href="#/identity">Visual identity</a><a href="#/connect">Contact</a><a href="#/privacy">Privacy</a><a href="#/studio">Studio</a>`;
}
function clock(){
 const rn=reginaNow();
 if(lastReginaDate&&rn.date!==lastReginaDate){
  lastReginaDate=rn.date;
  syncEventNotice();
 }
 let t=$('.place time');if(t)t.textContent=new Date().toLocaleTimeString('en-CA',{hour12:false,timeZone:'America/Regina'})
}
setInterval(clock,1000);
function toggleNav(){
 const on=$('header').classList.toggle('open');
 $('#burger').setAttribute('aria-expanded',on);$('#burger').innerHTML=(on?'Close':'Menu')+' <i></i>';
 $('#panel').hidden=!on;
 $('main').inert=on;$('footer').inert=on;
 if(!on)$('#burger').focus()
}
function identity(){
 if(demo||(!ready&&problem)){
  return `<section class="pad Milk people"><div class="mono">Rebirth Worship / Private</div><h1>Sorry, not authorised.</h1><p class="lead">Visual identity is only available when connected and signed in with the Rebirth Worship Google account.</p>${problem?'<p>'+esc(problem)+'</p>':''}</section>`
 }
 if(!DB.allowed()){
  return `<section class="pad Milk people"><div class="mono">Rebirth Worship / Private</div><h1>Visual identity</h1><p class="lead">Sign in with the authorized Rebirth Worship Google account to access the visual identity manual, marks and typefaces.</p><button class="pill" onclick="signIn()" ${ready?'':'disabled'}>Sign in with Google</button><p class="feedback" role="alert"></p></section>`
 }
 const rows=(test)=>files.filter(f=>test.test(f)&&!(test.source.includes("Wordmarks")&&f.includes("SEEDS"))).map(f=>`<a class="resource" href="${typeof assets==='undefined'?f:assets[f]}" download="${f.split('/').pop()}"><span>${f.endsWith('/Seeds.svg')?'SEEDS Varsity':f.includes('OFL')?f.split('/')[1]+' licence':f.split('/').pop().split('.')[0].replaceAll('-',' ').replace('_400Regular','')}</span><small>${f.split('.').pop().toUpperCase()} ↓</small></a>`).join('');
 return `<section class="pad kit"><h1>Visual identity</h1>
 <div class="spread"><div>${art.logo}</div><div><h2>The r in Rebirth</h2><p>Follow the stem up and to the right to find the letter r. Its reflection forms a shoot rising from the soil. In John 12:24, Jesus speaks of a grain of wheat that falls to the ground and dies. From that single grain comes much fruit.</p>${rows(/Manual.pdf/)}</div></div>
 <div class="spread"><div>${art.number}</div><div><h2>Marks</h2>${rows(/marks\/(?!Seeds)/)}</div></div>
 <div class="spread"><div>${art.varsity}${art.english}</div><div><h2>SEEDS</h2>${rows(/Seeds|SEEDS/)}</div></div>
 <div class="spread"><div>Born of God</div><div><h2>Lettering & colour</h2>${rows(/Wordmarks|Old-English.pdf|Varsity.pdf|Colours|Story/)}</div></div>
 <div class="spread"><div>Aa</div><div><h2>Typography</h2>${rows(/ttf|OFL|Typography/)}</div></div></section>`
}

function isYT(url){
 if(!https(url))return false;
 const u=new URL(url);
 return /^(www\.|music\.|m\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)&&u.pathname.length>1
}
function videoInfo(){
 if(isYT(settings.youtube))return {title:settings.videoTitle||'Rebirth Worship',video:settings.youtube};
 return sorted('music').find(x=>isYT(x.video))
}
function legacyTeamPage(){
 const members=(settings.council||'').split('\n').filter(x=>x.trim()).map(x=>x.split('|'));
 return `<section class="pad Milk people"><div class="mono">Rebirth Worship / Regina</div><h1>Council</h1>
 ${members.map(([n,r])=>`<div class="resource"><h3>${esc(n.trim())}</h3><span>${esc(r?.trim())}</span></div>`).join('')}
 <a class="pill" href="#/connect">Contact the council</a></section>`
}
function valuesPage(){
 return `<section class="pad Lilac people"><div class="mono">Worship / Fellowship / Community</div><h1>Mission &amp; Vision</h1>
 ${['mission','vision'].map(k=>settings[k]?`<div class="resource"><h3>${k==='vision'?'Vision':'Mission'}</h3><p>${esc(settings[k])}</p></div>`:'').join('')}
 <a class="pill" href="#/about">About our fellowship</a></section>`
}
function watchPage(){
 const v=videoInfo();
 return `<section class="pad Orange people"><div class="mono">YouTube / Rebirth Worship</div><h1>${esc(v?.title||'YouTube')}</h1>${v?ext(v.video,'Watch on YouTube ↗','pill'):''}</section>`
}
function marqueeSection(hp){
 if(hp.marqueeEnabled===false)return '';
 const raw=(hp.marqueeText||'WE THAT ARE BORN OF GOD • REBIRTH WORSHIP').trim();
 const segs=raw.split(/[•|]+/).map(s=>s.trim()).filter(Boolean);
 const parts=segs.length?segs:['WE THAT ARE BORN OF GOD','REBIRTH WORSHIP'];
 const dur=hp.marqueeSpeed==='Fast'?'18s':hp.marqueeSpeed==='Medium'?'28s':'42s';
 const dir=hp.marqueeDirection==='Left to right'?'reverse':'normal';
 const renderHalf=()=>parts.concat(parts).map((txt,i)=>`<span class="${i%2===0?'mqPoster':'mqSerif'}">${esc(txt)}</span><span class="mqDot" aria-hidden="true">•</span>`).join('');
 const unit=renderHalf();
 return `<section class="marqueeBand${marqueePaused||!playing?' mqPaused':''}" aria-label="Continuous editorial statement">
  <div class="mqRail" style="--mqDur:${dur};--mqDir:${dir}">
   <div class="mqTrack">${unit}</div>
   <div class="mqTrack" aria-hidden="true">${unit}</div>
  </div>
  <button type="button" class="mqToggle mono" aria-pressed="${marqueePaused||!playing}" aria-label="${marqueePaused||!playing?'Play scrolling typography':'Pause scrolling typography'}" onclick="toggleMarquee()">${marqueePaused||!playing?'Play ▷':'Pause Ⅱ'}</button>
 </section>`;
}
function toggleMarquee(){
 const band=$('.marqueeBand');if(!band)return;
 marqueePaused=!marqueePaused;
 const off=marqueePaused||!playing;
 band.classList.toggle('mqPaused',off);
 const btn=$('.mqToggle');
 if(btn){
  btn.setAttribute('aria-pressed',off);
  btn.setAttribute('aria-label',off?'Play scrolling typography':'Pause scrolling typography');
  btn.textContent=off?'Play ▷':'Pause Ⅱ';
 }
}
function carouselSection(tracks,hp){
 if(hp.carouselEnabled===false||!tracks.length)return '';
 const canLoop=tracks.length>=4;
 const items=canLoop?[...tracks,...tracks,...tracks]:tracks;
 const card=t=>`<a class="carouselCard" href="#/music/${esc(t.id)}" draggable="false">
  <div class="carouselArt">${cover(t)}<span class="carouselListen mono" aria-hidden="true">▶ Listen ↗</span></div>
  <h3>${esc(t.title)}</h3>
  <p>${esc(t.artist)}</p>
  <div class="mono">${esc(t.type||'Release')} · ${esc((t.date||'').slice(0,4))}</div>
 </a>`;
 return `<section class="rack Milk" aria-label="Music collection carousel">
  <div class="carouselHead">
   <div><div class="mono">Curated collection</div><a class="under carouselAll" href="#/music">All Music ↗</a></div>
   <div class="carouselNav">
    <button type="button" aria-label="Previous release" onclick="stepCarousel(-1)">←</button>
    <button type="button" aria-label="Next release" onclick="stepCarousel(1)">→</button>
   </div>
  </div>
  <div class="carouselViewport" tabindex="0" data-loop="${canLoop?'1':'0'}" data-count="${tracks.length}" aria-label="Horizontally scrolling music releases">${items.map(card).join('')}</div>
 </section>`;
}
function stopCarousel(){clearInterval(carouselTimer);carouselTimer=null}
function stepCarousel(dir){
 const vp=$('.carouselViewport');if(!vp)return;
 const card=$('.carouselCard',vp);
 const gap=parseFloat(getComputedStyle(vp).columnGap||getComputedStyle(vp).gap||'24')||24;
 const step=(card?card.offsetWidth:320)+gap;
 const loop=vp.dataset.loop==='1',cnt=Number(vp.dataset.count||0);
 if(loop&&cnt>=4){
  const setWidth=step*cnt;
  if(vp.scrollLeft<step*0.5)vp.scrollLeft+=setWidth;
  else if(vp.scrollLeft>setWidth*2-step*0.5)vp.scrollLeft-=setWidth;
 }else{
  if(dir>0&&vp.scrollLeft+vp.clientWidth>=vp.scrollWidth-12){vp.scrollTo({left:0,behavior:playing?'smooth':'instant'});return}
  if(dir<0&&vp.scrollLeft<=12){vp.scrollTo({left:vp.scrollWidth,behavior:playing?'smooth':'instant'});return}
 }
 vp.scrollBy({left:dir*step,behavior:playing?'smooth':'instant'});
}
function initMusicCarousel(hp){
 stopCarousel();
 const vp=$('.carouselViewport');if(!vp)return;
 const loop=vp.dataset.loop==='1',cnt=Number(vp.dataset.count||0);
 if(loop&&cnt>=4){
  const card=vp.querySelector('.carouselCard');
  const gap=parseFloat(getComputedStyle(vp).columnGap||getComputedStyle(vp).gap||'24')||24;
  const setWidth=((card?card.offsetWidth:320)+gap)*cnt;
  vp.scrollLeft=setWidth;
  let wrapT=null;
  vp.addEventListener('scroll',()=>{
   clearTimeout(wrapT);
   wrapT=setTimeout(()=>{
    if(vp.scrollLeft<setWidth*0.35)vp.scrollLeft+=setWidth;
    else if(vp.scrollLeft>setWidth*1.85)vp.scrollLeft-=setWidth;
   },140);
  },{passive:true});
 }
 let dragging=false,startX=0,startScroll=0,moved=false,hovered=false;
 vp.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  dragging=true;moved=false;startX=e.clientX;startScroll=vp.scrollLeft;vp.classList.add('dragging');
 });
 vp.addEventListener('pointermove',e=>{
  if(!dragging)return;
  const dx=e.clientX-startX;
  if(Math.abs(dx)>6)moved=true;
  if(moved)vp.scrollLeft=startScroll-dx;
 });
 const endDrag=()=>{dragging=false;vp.classList.remove('dragging')};
 vp.addEventListener('pointerup',endDrag);
 vp.addEventListener('pointercancel',endDrag);
 vp.addEventListener('click',e=>{if(moved){e.preventDefault();moved=false}},true);
 vp.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'){e.preventDefault();stepCarousel(1)}
  else if(e.key==='ArrowLeft'){e.preventDefault();stepCarousel(-1)}
 });
 const pauseEnter=()=>{hovered=true};
 const pauseLeave=()=>{hovered=false};
 vp.addEventListener('mouseenter',pauseEnter);
 vp.addEventListener('mouseleave',pauseLeave);
 vp.addEventListener('focusin',pauseEnter);
 vp.addEventListener('focusout',pauseLeave);
 if(hp.carouselAuto!==false){
  const ms=Math.max(2,Math.min(30,Number(hp.carouselInterval||5)))*1000;
  carouselTimer=setInterval(()=>{
   if(!$('#stream')||hovered||dragging||!playing||document.hidden)return;
   stepCarousel(1);
  },ms);
 }
}
function explore(){
 if(!$('#stream')){
 const hp=homepageConfig();
 const tracks=sorted('music'),x=tracks[0],v=videoInfo(),letter=allSeeds()[0];
 $('main').insertAdjacentHTML('afterend',`<div id="stream" tabindex="-1">
 ${marqueeSection(hp)}
 <section class="creed"><div class="mono">Rebirth Worship &nbsp; / &nbsp; Regina, SK</div><h2><span>Worship.</span><span>Fellowship.</span><span>Community.</span></h2></section>
 ${x||v?`<section class="newest Milk">${x?`<a href="#/music/${x.id}" class="featureSong">${cover(x)}<div><div class="mono">Latest release / ${esc(x.type)}</div><h2>${esc(x.title)}</h2><p>${esc(x.artist)}</p><span class="under">Listen ↗︎</span></div></a>`:''}
 ${v?`<a href="${esc(https(v.video))}" target="_blank" rel="noopener" class="film"><small class="mono">▶ Latest on YouTube</small><span>${esc(v.title)} ↗︎</span></a>`:''}</section>`:''}
 <section class="journalRow Plum"><a href="#/seeds">${mast()}</a><div><div class="mono">${letter?month(letter.date):'Our monthly letter'}</div>
 ${letter?`<h2>${esc(letter.title)}</h2><p>By ${esc(letter.contributor?.name||letter.author)}</p><a class="under" href="#/seeds/${esc(letter.id)}">Read the letter ↗︎</a>`:`<p>${esc(settings.news)}</p><a class="under" href="#/seeds">Explore SEEDS ↗︎</a>`}</div></section>
 ${carouselSection(tracks,hp)}
 <div class="endbar"><span class="mono">Rebirth Worship · Regina, SK</span><button onclick="returnHome()">Back to 1224 ↑</button></div></div>`);
 initMusicCarousel(hp);
 const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('arrived');obs.unobserve(e.target)}}));
 all('#stream section').forEach(s=>obs.observe(s))
 }
 const stream=$('#stream');stream.focus({preventScroll:true});stream.scrollIntoView({behavior:playing?'smooth':'instant'})
}
function returnHome(){
 stopCarousel();
 if(route()[0]==='latest')location.hash='#/';
 else{window.scrollTo({top:0,behavior:'instant'});$('#stream')?.remove();$('.numerals').focus({preventScroll:true})}
}
if(typeof addEventListener==='function'){
 addEventListener('scroll',()=>{
  const bar=document.querySelector('#readProgress span');
  if(!bar)return;
  const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
  bar.style.width=Math.min(100,Math.max(0,(scrollY/max)*100)).toFixed(1)+'%';
 },{passive:true});
}
