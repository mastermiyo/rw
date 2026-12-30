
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
 return `<section class="pad seedIntro Plum"><div class="seedHead">${mast()}<div><p>SEEDS is the Rebirth Worship blog. Read reflections on Scripture, stories of faith and songs from our community.</p><div class="actions"><a href="#/subscribe" class="pill">${mailIcon} Get email alerts</a><a href="#/editorial-team" class="pill outline">SEEDS editorial team</a></div></div></div>
 ${x?`<a href="#/seeds/${esc(x.id)}" class="feature ${tone(x.tone)} reveal"><div>${x.cover&&safeImage(x.cover)?`<img class="featureCoverImg" src="${esc(safeImage(x.cover))}" alt="${esc(x.title)}">`:lines(2)}</div><div><div class="mono">${x.issueNumber?`Issue #${x.issueNumber} &nbsp; / &nbsp; `:''}${month(x.date)}${x.reference?' &nbsp; / &nbsp; '+esc(x.reference):''}</div><${short?'h2':'h1'}>${esc(x.title)}</${short?'h2':'h1'}><p>${esc(x.summary)}</p><span class="under">Read post · ${esc(authorName)}</span></div></a>`:''}
 ${short?'<a class="under more" href="#/seeds">Browse SEEDS</a>':''}</section>
 ${short||!a.length?'':`<section class="pad Milk"><h2>All posts.</h2>${`<div class="search"><input aria-label="Search by title, writer or passage" type="search" placeholder="Search by title, writer or passage" oninput="filterItems()"><select aria-label="Filter" onchange="filterItems()"><option value="">All years</option>${[...new Set(a.map(x=>(x.date||'').slice(0,4)).filter(Boolean))].map(t=>`<option>${esc(t)}</option>`).join('')}</select></div><p id="noResults" hidden>No matches. Try a different title or filter.</p>`}${a.map(issueRow).join('')}</section>`}`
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
 return `${sample?'':'<div id="readProgress" class="readProgress" aria-hidden="true"><span></span></div>'}<article class="Milk seedsEdition">${inside}</article>${!sample?`<section class="pad Plum readInvite"><div class="split"><div>${mast()}<h3>Receive SEEDS every month.</h3></div><div><p>SEEDS is the Rebirth Worship blog. Read reflections on Scripture, stories of faith and songs from our community.</p><div class="actions"><a class="pill" href="#/subscribe">${mailIcon} Get email alerts</a><a class="pill outline" href="#/seeds">Browse archive</a></div></div></div>${related.length?`<div class="relatedBlock"><div class="mono">${esc(headings.archive||'Previous & related editions')}</div>${related.map(r=>issueRow(r)).join('')}</div>`:''}</section>`:''}`
}
function downloadIssueHtml(id){
 const x=allSeeds().find(v=>v.id===id);if(!x)return;
 saveFile((x.id||'SEEDS')+'.html',letterFile({...x,author:x.contributor?.name||x.author,html:x.article?.html||x.html}));
}
async function copyLink(){try{await navigator.clipboard.writeText(location.href);notify('Link copied.')}catch{prompt('Copy the link',location.href)}}
function about(short){
 return `<section class="pad split Orange story"><div>${mark('3-We-that-are-born-of-God-White','We that are born of God')}</div><div><div class="mono">${esc(settings.eyebrow)} &nbsp; / &nbsp; Regina, SK</div><${short?'h2':'h1'}>${short?'About us.':'About Rebirth Worship'}</${short?'h2':'h1'}><p class="lead">${esc(settings.intro)}</p>${short?'<a href="#/about" class="under">About Rebirth</a>':`${settings.about.split(/\n\n+/).map(t=>`<p class="plain">${esc(t)}</p>`).join('')}<div class="actions"><a class="pill" href="#/members">Members</a><a class="pill" href="#/council">Council</a></div><a class="pill" href="#/connect">Get in touch</a>`}</div></section>`
}
function contact(){
 return `<section class="pad Milk"><div class="mono">Contact · Regina, SK</div><h1>Get in touch.</h1><p class="lead">For invitations, questions about a gathering or a note to the SEEDS editors, write to us.</p><a class="under" href="mailto:${encodeURIComponent(settings.email).replace('%40','@')}">${esc(settings.email)}</a><div class="actions">${ext(settings.social,settings.socialLabel,'pill outline')}<a class="pill" href="#/subscribe">SEEDS</a></div></section>`
}
async function joinSeeds(form){
 const button=form.querySelector('button'),status=form.querySelector('[role=status]');
 if(button.disabled)return;
 const body=new URLSearchParams(new FormData(form));
 body.set('format','json');body.set('alertConsent','yes');
 button.disabled=true;
 status.textContent='Saving your subscription…';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await fetch(CONFIG.newsletter,{method:'POST',body,credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!response.ok)throw Error();
  const result=await response.json();
  if(typeof result.message!=='string'||typeof result.ok!=='boolean')throw Error();
  status.textContent=result.message;
  if(result.ok)form.reset();
 }catch{
  status.textContent='Unable to verify signup. Please try again or contact rebirth.worshippers@gmail.com.';
 }finally{clearTimeout(timer);button.disabled=false}
}
function subscribe(){
 const canSend=!demo&&!preview&&MAIL&&ready;
 return `<section class="pad subscribe Plum split"><div>${mast()}<p class="lead">SEEDS is the Rebirth Worship blog. Read reflections on Scripture, stories of faith and songs from our community.</p><a class="under" href="#/seeds">Browse the blog</a></div>
 <div><h1>New post alerts.</h1>${canSend?`<form action="${esc(CONFIG.newsletter)}" method="post" onsubmit="event.preventDefault();joinSeeds(this)"><input type="hidden" name="action" value="subscribe"><label>Full name (optional)<input type="text" name="name" autocomplete="name" maxlength="120" placeholder="Your name"></label><label>Email address<input type="email" name="email" autocomplete="email" required maxlength="180" placeholder="you@example.com"></label><label class="trap" aria-hidden="true">Leave blank<input name="website" tabindex="-1" autocomplete="off"></label><label class="agree"><input type="checkbox" name="consent" value="yes" required>Yes, email me when Rebirth Worship shares a new SEEDS post. I can unsubscribe at any time.</label><button class="pill">${mailIcon} Subscribe</button><p role="status">Get a short summary and a link to read the post the next morning.</p></form>`:`<p>${demo||preview?'Preview only. Email signup opens once the mailing service is connected.':'Subscriptions are paused. You can still read the blog online.'}</p><a class="pill" href="#/connect">Contact Rebirth</a>`}<p><a class="under" href="#/privacy">How we handle your email</a></p></div></section>`
}
function privacy(){return `<section class="pad Milk"><div class="prose"><h1>Privacy.</h1><p>Rebirth Worship uses your email address to record your consent and send SEEDS. A private Google Sheet stores your address, signup dates, subscription status and a delivery record. Our mailing script runs on Google Apps Script. We send letters individually and use no tracking pixels.</p><p>Use the unsubscribe link in any issue to stop delivery. We retain a record to prevent repeat sends. To request a correction or deletion, <a href="#/connect">write to us</a>. Checking the consent box and subscribing adds eligible addresses directly.</p><p>Our site uses Firebase for hosting, published content and the editor’s Google session. Listening links and maps open other services with their own privacy practices.</p></div></section>`}
const pages={
 music,gatherings,seeds,about,subscribe,connect:contact,privacy,identity,mission:valuesPage,
 council:()=>typeof teamPage==='function'?teamPage():legacyTeamPage(),
 members:()=>membersPage(),library:libraryPage,
 'editorial-team':()=>typeof editorialTeamPage==='function'?editorialTeamPage():'<section class="pad Milk"><h1>Editorial team</h1></section>',
 watch:watchPage
};


let stopHomeSeeds;
function render(){
 stopHomeSeeds?.();stopHomeSeeds=null;
 stopCarousel();stopEventRotation();cancelPullFrame();detachPullListeners();
 let [k,id]=route();if(k==='board')k='council';const enter=k==='latest';k=enter?'':k||'';$('#stream')?.remove();
 if(!isStudio()&&k==='main')k='';
 if(k==='studio')preview=false;
 edition=preview&&draft?draft:live;settings=edition.settings;
 const studio=k==='studio',publisher=(k==='seeds'&&id==='publisher');
 const wantLock=!k&&!enter;
 $('body').className=(settings.theme==='Dusk'?'dusk ':'')+(studio?'studio ':'')+(publisher?'publisherMode ':'')+(wantLock?'pullLocked':'');
 if(!k){pullState=enter?'entered':'idle'}else{pullState='entered'}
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
  if($('#libRoot'))RWLibrary.mount();
  setMotion();cancelAnimationFrame(raf);
  if(!k){
   mountHomeStream(enter);
   startEventRotation();
   if(enter){history.replaceState(null,'','#/');unlockHomeEntered(true)}
   else{initPullCurtain();syncStreamLock(true)}
  }
  if(!studio&&!publisher&&playing){
  const obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}}),{threshold:.03});
  all('.reveal,.heading').forEach(el=>{el.classList.add('waiting');obs.observe(el)})
  }
  window.scrollTo({top:0,behavior:'instant'});$('main').focus({preventScroll:true});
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
 else if(k==='library'){title='Library | Rebirth Worship';desc='Constitution and approved documents of Rebirth Worship.';img=base+'/og/about.png';canon=base+'/library'}
 else if(k==='members'){title='Members | Rebirth Worship';desc='Meet the people who make up our fellowship in Regina.';img=base+'/og/about.png';canon=base+'/members'}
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
 return `<div id="pullCurtain" class="pullCurtain" aria-label="Rebirth Worship entrance">
  <svg id="pullSheet" class="pullSheet" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1440 900">
   <defs>
    <filter id="pullEdgeShadow" x="-10%" y="-10%" width="120%" height="130%">
     <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#180817" flood-opacity="0.16"/>
    </filter>
   </defs>
   <path id="pullShadowPath" fill="#180817" fill-opacity="0" d="M0 0 H1440 V900 H0 Z"/>
   <path id="pullPath" fill="var(--ground)" d="M0 0 H1440 V900 H0 Z"/>
   <path id="pullEdgeLine" fill="none" stroke="var(--type)" stroke-opacity="0" stroke-width="1.5" d="M0 900 H1440"/>
  </svg>
  <section class="opening" id="pullContent">
   <a href="#/latest" class="numerals" draggable="false" title="Pull upward or press Enter to explore Rebirth Worship" aria-label="1224. Pull upward or press Enter to enter Rebirth Worship" onclick="event.preventDefault();if(event.detail===0||!playing||reducedMotionPref())triggerSnapEnter()">${art.number}</a>
   <div id="homeEventSlot" class="homeEventSlot">${notice}</div>
   <div class="baseline"><a href="#/about" class="passage">${esc(settings.headline)}</a>
   <h1>${esc(settings.tagline)}</h1>
   <div class="chips" aria-label="Colour themes">${palette.map(([name,bg],i)=>`<button aria-label="${name}" title="${name}" aria-pressed="${i===choice}" onclick="paint(${i})" style="--chip:${bg}"></button>`).join('')}</div></div>
  </section>
  <button type="button" id="pullCue" class="pullCue" aria-label="Pull upward to enter, or press Enter" onclick="if(event.detail===0||reducedMotionPref())triggerSnapEnter()">
   <span class="pullBarTrack" aria-hidden="true"><span class="pullBar" id="pullBar"></span></span>
   <span class="pullLabel mono" id="pullLabel">PULL TO ENTER</span>
  </button>
 </div>`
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
 const menu=[['','Home'],['latest','Latest'],...links.filter(([key])=>key!=='about'),...(videoInfo()?[['watch','YouTube']]:[]),['members','Members'],['council','Council'],...customGroups,['mission','Mission & Vision'],...links.filter(([key])=>key==='about'),['library','Library'],['identity','Visual identity'],['connect','Contact']];
 $('header').className='top';
 $('header').innerHTML=`<a class="signature" href="#/" aria-label="Rebirth Worship home">${art.logo}</a>
 <span class="place">Regina, SK &nbsp; / &nbsp; <time></time></span>
 <div class="switches"><a href="#/seeds">SEEDS ↗︎</a><button id="burger" onclick="toggleNav()" aria-expanded="false" aria-controls="panel">Menu <i></i></button></div>
 <nav id="panel" hidden>${menu.map(([n,t])=>`<a href="#/${n}" ${k===n?'aria-current="page"':''}>${esc(t)} <span>↗</span></a>`).join('')}<div class="minor"><a href="#/studio">Studio</a><a href="#/seeds/publisher">Publisher</a><a href="#/privacy">Privacy</a></div></nav>`;
 clock();
 $('footer').innerHTML=`<a class="signature" href="#/">${art.logo}</a><a href="#/members">Members</a><a href="#/council">Council</a><a href="#/library">Library</a><a href="#/identity">Visual identity</a><a href="#/connect">Contact</a><a href="#/privacy">Privacy</a><a href="#/studio">Studio</a><a href="https://music.rebirthworship.org/" style="font-size:12px;letter-spacing:.12em;opacity:.76;display:inline-flex;align-items:center;min-height:44px;min-width:44px;justify-content:center">RAW</a>`;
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
function libraryPage(){return RWLibrary.page()}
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
const PULL_THRESHOLD=0.45;
let pullState='idle';
let pullPeak=0,pullEdge=0,pullPeakV=0,pullEdgeV=0;
let pullApexX=0.5,pullApexXTarget=0.5,pullApexXV=0;
let pullTargetPeak=0,pullTargetEdge=0,pullRawRatio=0;
let pullRaf=null,pullLastT=0,pullActivePtr=null,pullStartY=0,pullDragging=false,pullMoved=false;
let wheelRawPx=0,wheelIdleTimer=null,pullSnapElapsed=0;
let pullAbort=null,pullHintDismissed=false;
let pullW=1440,pullH=900,pullHeadH=100,pullEls=null,pullViewBox='',pullLastLabel='';
function reducedMotionPref(){return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}
function cancelPullFrame(){if(pullRaf){cancelAnimationFrame(pullRaf);pullRaf=null}clearTimeout(wheelIdleTimer);wheelIdleTimer=null}
function detachPullListeners(){if(pullAbort){pullAbort.abort();pullAbort=null}pullDragging=false;pullActivePtr=null}
function rubberPullMap(rawRatio,H){
 const r=Math.max(0,rawRatio);
 return H*0.58*(1-Math.exp(-r*1.76));
}
function cachePullElements(){
 const curtain=$('#pullCurtain');
 if(!curtain){pullEls=null;return null}
 const header=$('header.top');
 pullEls={
  curtain,
  svg:$('#pullSheet'),
  path:$('#pullPath'),
  edgeLine:$('#pullEdgeLine'),
  shPath:$('#pullShadowPath'),
  content:$('#pullContent'),
  nums:$('.numerals',curtain),
  cue:$('#pullCue'),
  bar:$('#pullBar'),
  lbl:$('#pullLabel'),
  header,
  stream:$('#stream')
 };
 pullViewBox='';
 pullLastLabel='';
 measurePull();
 return pullEls;
}
function measurePull(){
 pullW=Math.max(1,(typeof window!=='undefined'&&window.innerWidth)||1440);
 pullH=Math.max(1,(typeof window!=='undefined'&&window.innerHeight)||900);
 const hdr=pullEls?.header||$('header.top');
 pullHeadH=hdr&&typeof hdr.getBoundingClientRect==='function'?hdr.getBoundingClientRect().height:0;
}
function latestSeedsPost(){
 // Older Studio posts have only an edition date. Publisher records the actual release time.
 const released=x=>Date.parse(x.publishedAt||x.date)||0;
 return allSeeds().filter(x=>x.id&&x.title&&(!x.status||x.status==='published'))
  .sort((a,b)=>released(b)-released(a))[0];
}
function homeSeedsPost(x){
 const intro='SEEDS is the Rebirth Worship blog. We share reflections on Scripture, stories of faith and songs from our community.';
 if(!x)return `<a class="journalWelcome Plum" href="#/seeds">
  <div class="journalArt" aria-hidden="true">${mast()}</div>
  <div><p>${intro}</p><span class="journalRead">Explore SEEDS <span aria-hidden="true">↗︎</span></span></div>
 </a>`;
 const cover=safeImage(x.cover);
 const author=x.contributor?.name||x.author||'Rebirth Worship';
 const date=x.date||(x.publishedAt||'').slice(0,10);
 const summary=String(x.summary||x.subtitle||'').trim();
 return `<div class="journalRow Plum">
  <a class="journalIntro" href="#/seeds">
   <div class="journalArt" aria-hidden="true">${mast(x.masthead)}</div>
   <p>${intro}</p><span class="journalRead">Explore SEEDS <span aria-hidden="true">↗︎</span></span>
  </a>
  <a class="journalFeature" href="#/seeds/${esc(x.id)}" aria-labelledby="homeSeedsLabel homeSeedsTitle">
  ${cover?`<div class="journalArt"><img src="${esc(cover)}" loading="lazy" alt=""></div>`:''}
  <div class="journalStory">
   <div class="journalMeta mono"><span id="homeSeedsLabel">Latest from SEEDS</span>${date?`<time datetime="${esc(date)}">${dt(date)}</time>`:''}</div>
   <h2 id="homeSeedsTitle">${esc(x.title)}</h2>
   <div class="journalBy">By ${esc(author)}</div>
   ${summary?`<p>${esc(summary)}</p>`:''}
   <span class="journalRead">Read the post <span aria-hidden="true">↗︎</span></span>
  </div>
  </a>
 </div>`;
}
function streamMarkup(post=homeSeedsPost(latestSeedsPost())){
 const hp=homepageConfig();
 const tracks=sorted('music'),x=tracks[0],v=videoInfo();
 return `<div id="stream" tabindex="-1">
 ${marqueeSection(hp)}
 <section class="creed"><div class="mono">Rebirth Worship &nbsp; / &nbsp; Regina, SK</div><h2><span>Worship.</span><span>Fellowship.</span><span>Community.</span></h2></section>
 ${x||v?`<section class="newest Milk">${x?`<a href="#/music/${x.id}" class="featureSong">${cover(x)}<div><div class="mono">Latest release / ${esc(x.type)}</div><h2>${esc(x.title)}</h2><p>${esc(x.artist)}</p><span class="under">Listen ↗︎</span></div></a>`:''}
 ${v?`<a href="${esc(https(v.video))}" target="_blank" rel="noopener" class="film"><small class="mono">▶ Latest on YouTube</small><span>${esc(v.title)} ↗︎</span></a>`:''}</section>`:''}
 <section id="homeSeeds" aria-label="SEEDS by Rebirth Worship">${post}</section>
 ${carouselSection(tracks,hp)}
 <div class="endbar"><span class="mono">Rebirth Worship · Regina, SK</span><button type="button" onclick="returnHome()">Back to 1224 ↑</button></div></div>`;
}
function mountHomeStream(isEntered){
 if(!$('#stream')){
  let last=homeSeedsPost(latestSeedsPost());
  $('main').insertAdjacentHTML('afterend',streamMarkup(last));
  const slot=$('#homeSeeds');
  if(!preview)stopHomeSeeds=DB.watchPublished?.(()=>{
   const html=homeSeedsPost(latestSeedsPost());
   if(html!==last){slot.innerHTML=html;last=html}
  });
  initMusicCarousel(homepageConfig());
  const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('arrived');obs.unobserve(e.target)}}));
  all('#stream section').forEach(s=>obs.observe(s));
 }
 if(pullEls)pullEls.stream=$('#stream');
 syncStreamLock(!isEntered);
}
function syncStreamLock(locked){
 const stream=$('#stream'),foot=$('footer');
 if(foot){foot.inert=locked;if(locked)foot.setAttribute('aria-hidden','true');else foot.removeAttribute('aria-hidden')}
 if(!stream)return;
 stream.inert=locked;
 if(locked){
  stream.setAttribute('aria-hidden','true');
  document.body.classList.add('pullLocked');
  document.body.classList.remove('pullEntered');
 }else{
  stream.removeAttribute('aria-hidden');
  document.body.classList.remove('pullLocked');
  document.body.classList.add('pullEntered');
  stream.style.transform='';
  stream.style.opacity='';
 }
}
function drawPullFrame(){
 const e=pullEls||{
  curtain:$('#pullCurtain'),svg:$('#pullSheet'),path:$('#pullPath'),edgeLine:$('#pullEdgeLine'),
  shPath:$('#pullShadowPath'),content:$('#pullContent'),nums:$('.numerals'),cue:$('#pullCue'),
  bar:$('#pullBar'),lbl:$('#pullLabel'),header:$('header.top'),stream:$('#stream')
 };
 if(!e.curtain||!e.svg||!e.path)return;
 const W=pullW||Math.max(1,(typeof window!=='undefined'&&window.innerWidth)||1440);
 const H=pullH||Math.max(1,(typeof window!=='undefined'&&window.innerHeight)||900);
 const vb=`0 0 ${W} ${H}`;
 if(pullViewBox!==vb&&e.svg.getAttribute('viewBox')!==vb){e.svg.setAttribute('viewBox',vb);pullViewBox=vb}
 const cx=Math.max(W*0.08,Math.min(W*0.92,pullApexX*W));
 const yPeak=H-pullPeak;
 const yEdge=H-pullEdge;
 const cp1x=cx*0.46;
 const cp2x=cx*0.58;
 const cp3x=cx+(W-cx)*0.42;
 const cp4x=cx+(W-cx)*0.54;
 const cxf=cx.toFixed(2),yPf=yPeak.toFixed(2),yEf=yEdge.toFixed(2);
 const c1=cp1x.toFixed(2),c2=cp2x.toFixed(2),c3=cp3x.toFixed(2),c4=cp4x.toFixed(2);
 const curve=`C ${c4} ${yEf}, ${c3} ${yPf}, ${cxf} ${yPf} C ${c2} ${yPf}, ${c1} ${yEf}, 0 ${yEf}`;
 e.path.setAttribute('d',`M 0 0 H ${W} V ${yEf} ${curve} Z`);
 const bowMag=Math.abs(pullPeak-pullEdge);
 const activeVis=Math.min(1,Math.max(0,(Math.max(Math.abs(pullPeak),Math.abs(pullEdge))-1.5)/24));
 if(e.edgeLine){
  e.edgeLine.setAttribute('d',`M ${W} ${yEf} ${curve}`);
  e.edgeLine.setAttribute('stroke-opacity',(activeVis*0.20).toFixed(3));
 }
 if(e.shPath){
  const shOff=Math.min(18,Math.max(0,bowMag*0.075));
  const yEs=(yEdge+shOff).toFixed(2),yPs=(yPeak+shOff).toFixed(2);
  e.shPath.setAttribute('d',`M 0 0 H ${W} V ${yEs} C ${c4} ${yEs}, ${c3} ${yPs}, ${cxf} ${yPs} C ${c2} ${yPs}, ${c1} ${yEs}, 0 ${yEs} Z`);
  e.shPath.setAttribute('fill-opacity',(activeVis*0.10).toFixed(3));
 }
 const normPeak=Math.max(0,pullPeak/H);
 const tRatio=Math.min(1.4,pullRawRatio/PULL_THRESHOLD);
 if(e.content){
  const cLift=pullEdge*0.72+pullPeak*0.28;
  e.content.style.transform=Math.abs(cLift)>0.1?`translate3d(0,${(-cLift).toFixed(2)}px,0)`:'';
  const fadeOut=pullState==='snapping'?Math.max(0,1-Math.max(0,(pullPeak/H-0.25)*1.25)):1;
  e.content.style.opacity=fadeOut<0.999?fadeOut.toFixed(3):'';
 }
 if(e.nums){
  const stretch=pullState==='closing'?0:Math.max(0,Math.min(0.11,(pullPeak-pullEdge)/H*0.24));
  const sy=1+stretch,sx=1-stretch*0.26;
  e.nums.style.transform=stretch>0.0005?`scale(${sx.toFixed(4)},${sy.toFixed(4)})`:'';
 }
 if(e.cue){
  const cueLift=pullPeak*0.62+pullEdge*0.24;
  const cueFade=pullState==='snapping'?Math.max(0,1-Math.max(0,(pullPeak/H-0.18)*1.8)):pullState==='closing'?Math.min(1,Math.max(0,1-pullPeak/(H*0.35))):1;
  e.cue.style.transform=Math.abs(cueLift)>0.1?`translate3d(-50%,${(-cueLift).toFixed(2)}px,0)`:'';
  e.cue.style.opacity=cueFade<0.999?cueFade.toFixed(3):'';
  e.cue.classList.toggle('pullActive',pullState==='pulling'||pullState==='returning'||pullHintDismissed);
  e.cue.classList.toggle('pullReady',pullRawRatio>=PULL_THRESHOLD);
 }
 if(e.bar){
  const barScaleX=1+Math.min(1.6,tRatio*1.1)+Math.min(0.45,normPeak*0.75);
  e.bar.style.transform=`scaleX(${barScaleX.toFixed(3)})`;
 }
 if(e.lbl){
  const wantText=(pullState==='pulling'||pullState==='snapping')&&pullRawRatio>=PULL_THRESHOLD?'RELEASE TO ENTER':'PULL TO ENTER';
  if(pullLastLabel!==wantText&&e.lbl.textContent!==wantText){e.lbl.textContent=wantText;pullLastLabel=wantText}
 }
 if(e.stream&&pullState!=='entered'){
  const startShift=Math.max(120,H-pullHeadH-190);
  const rawReveal=Math.max(0,Math.min(1,(pullPeak*0.75+pullEdge*0.25)/(H*0.92)));
  const revealP=1-Math.pow(1-rawReveal,2.15);
  const sShift=(1-revealP)*startShift;
  e.stream.style.transform=Math.abs(sShift)>0.15?`translate3d(0,${sShift.toFixed(2)}px,0)`:'';
 }
}
function ensurePullLoop(){
 if(pullRaf)return;
 pullLastT=performance.now();
 pullRaf=requestAnimationFrame(stepPullPhysics);
}
function integrateSpring(pos,vel,target,k,d,dt){
 const acc=k*(target-pos)-d*vel;
 const nv=vel+acc*dt;
 const np=pos+nv*dt;
 return [np,nv];
}
function stepPullPhysics(now){
 pullRaf=null;
 const frameDt=Math.min(0.032,Math.max(0.001,(now-pullLastT)/1000));
 pullLastT=now;
 const H=pullH||Math.max(1,window.innerHeight||900);
 const subStep=0.004;
 let rem=frameDt;
 if(pullState==='pulling'){
  while(rem>0){
   const dt=Math.min(subStep,rem);rem-=dt;
   [pullPeak,pullPeakV]=integrateSpring(pullPeak,pullPeakV,pullTargetPeak,215,29,dt);
   [pullEdge,pullEdgeV]=integrateSpring(pullEdge,pullEdgeV,pullTargetEdge,175,26,dt);
   [pullApexX,pullApexXV]=integrateSpring(pullApexX,pullApexXV,pullApexXTarget,165,25,dt);
  }
  drawPullFrame();
  pullRaf=requestAnimationFrame(stepPullPhysics);
  return;
 }
 if(pullState==='returning'){
  while(rem>0){
   const dt=Math.min(subStep,rem);rem-=dt;
   [pullPeak,pullPeakV]=integrateSpring(pullPeak,pullPeakV,0,180,20,dt);
   [pullEdge,pullEdgeV]=integrateSpring(pullEdge,pullEdgeV,0,148,18,dt);
   [pullApexX,pullApexXV]=integrateSpring(pullApexX,pullApexXV,0.5,140,21,dt);
  }
  drawPullFrame();
  if(Math.abs(pullPeak)<0.35&&Math.abs(pullEdge)<0.35&&Math.abs(pullPeakV)<6&&Math.abs(pullEdgeV)<6){
   pullPeak=pullEdge=pullPeakV=pullEdgeV=pullTargetPeak=pullTargetEdge=pullRawRatio=wheelRawPx=0;
   pullApexX=pullApexXTarget=0.5;pullApexXV=0;
   pullState='idle';
   drawPullFrame();
   return;
  }
  pullRaf=requestAnimationFrame(stepPullPhysics);
  return;
 }
 if(pullState==='snapping'){
  pullSnapElapsed+=frameDt;
  const tPeak=H*1.16,tEdge=H*1.12;
  while(rem>0){
   const dt=Math.min(subStep,rem);rem-=dt;
   [pullPeak,pullPeakV]=integrateSpring(pullPeak,pullPeakV,tPeak,52,13,dt);
   [pullEdge,pullEdgeV]=integrateSpring(pullEdge,pullEdgeV,tEdge,34,11.5,dt);
   [pullApexX,pullApexXV]=integrateSpring(pullApexX,pullApexXV,0.5,110,19.5,dt);
  }
  drawPullFrame();
  if((pullEdge>=H*1.02&&pullPeak>=H*1.06)||pullSnapElapsed>1.15){
   unlockHomeEntered(false);
   return;
  }
  pullRaf=requestAnimationFrame(stepPullPhysics);
  return;
 }
 if(pullState==='closing'){
  while(rem>0){
   const dt=Math.min(subStep,rem);rem-=dt;
   [pullPeak,pullPeakV]=integrateSpring(pullPeak,pullPeakV,0,152,22.5,dt);
   [pullEdge,pullEdgeV]=integrateSpring(pullEdge,pullEdgeV,0,128,20.5,dt);
  }
  drawPullFrame();
  if(Math.abs(pullPeak)<0.45&&Math.abs(pullEdge)<0.45&&Math.abs(pullPeakV)<6&&Math.abs(pullEdgeV)<6){
   pullPeak=pullEdge=pullPeakV=pullEdgeV=pullTargetPeak=pullTargetEdge=pullRawRatio=wheelRawPx=0;
   pullApexX=pullApexXTarget=0.5;pullApexXV=0;
   pullState='idle';
   drawPullFrame();
   pullEls?.nums?.focus({preventScroll:true});
   return;
  }
  pullRaf=requestAnimationFrame(stepPullPhysics);
 }
}
function triggerSnapEnter(){
 if(pullState==='entered'||pullState==='snapping')return;
 cancelPullFrame();
 detachPullListeners();
 if(reducedMotionPref()){
  unlockHomeEntered(false);
  return;
 }
 measurePull();
 const H=pullH;
 pullPeakV=Math.max(pullPeakV,H*0.45);
 pullEdgeV=Math.max(pullEdgeV,H*0.06);
 pullSnapElapsed=0;
 pullState='snapping';
 ensurePullLoop();
}
function triggerReturnSpring(){
 pullRawRatio=0;wheelRawPx=0;pullTargetPeak=0;pullTargetEdge=0;
 pullState='returning';
 ensurePullLoop();
}
function unlockHomeEntered(skipFocus){
 cancelPullFrame();
 detachPullListeners();
 pullState='entered';
 pullPeak=pullEdge=pullPeakV=pullEdgeV=pullTargetPeak=pullTargetEdge=pullRawRatio=wheelRawPx=0;
 const curtain=pullEls?.curtain||$('#pullCurtain');
 if(curtain)curtain.hidden=true;
 const header=pullEls?.header||$('header.top');
 if(header){header.style.opacity='';header.style.transform=''}
 syncStreamLock(false);
 window.scrollTo({top:0,behavior:'instant'});
 if(!skipFocus)$('#stream')?.focus({preventScroll:true});
}
function bindPullEvents(){
 detachPullListeners();
 const els=cachePullElements();
 if(!els||typeof AbortController==='undefined')return;
 const curtain=els.curtain;
 pullAbort=new AbortController();
 const sig=pullAbort.signal;
 const isInteractive=t=>Boolean(!t?.closest?.('#pullCue')&&t?.closest?.('button,input,select,textarea,dialog,#panel,.chips,.upNotice,.passage'));
 curtain.addEventListener('pointerdown',e=>{
  if(pullState==='entered'||pullState==='snapping'||pullState==='closing')return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(isInteractive(e.target))return;
  measurePull();
  pullActivePtr=e.pointerId;
  pullStartY=e.clientY;
  pullDragging=true;
  pullMoved=false;
  pullApexXTarget=Math.max(0.08,Math.min(0.92,e.clientX/pullW));
  pullApexX=pullApexXTarget;
  pullApexXV=0;
  try{curtain.setPointerCapture(e.pointerId)}catch{}
 },{signal:sig});
 curtain.addEventListener('pointermove',e=>{
  if(!pullDragging||e.pointerId!==pullActivePtr)return;
  const dy=pullStartY-e.clientY;
  if(dy>4){
   if(!pullMoved){pullMoved=true;pullHintDismissed=true;pullState='pulling';clearTimeout(wheelIdleTimer)}
   pullRawRatio=dy/pullH;
   const curved=rubberPullMap(pullRawRatio,pullH);
   pullTargetPeak=curved;
   pullTargetEdge=curved*0.32;
   pullApexXTarget=Math.max(0.08,Math.min(0.92,e.clientX/pullW));
   ensurePullLoop();
  }else if(pullMoved){
   pullRawRatio=0;pullTargetPeak=0;pullTargetEdge=0;
   pullApexXTarget=Math.max(0.08,Math.min(0.92,e.clientX/pullW));
   ensurePullLoop();
  }
 },{signal:sig});
 const endDrag=e=>{
  if(!pullDragging||e.pointerId!==pullActivePtr)return;
  pullDragging=false;pullActivePtr=null;
  if(!pullMoved)return;
  pullMoved=false;
  if(pullRawRatio>=PULL_THRESHOLD)triggerSnapEnter();
  else triggerReturnSpring();
 };
 curtain.addEventListener('pointerup',endDrag,{signal:sig});
 curtain.addEventListener('pointercancel',endDrag,{signal:sig});
 window.addEventListener('wheel',e=>{
  if(pullState==='entered'||pullState==='snapping'||pullState==='closing')return;
  if(route()[0])return;
  if(e.target?.closest?.('#panel,dialog'))return;
  e.preventDefault();
  if(reducedMotionPref()){
   if(e.deltaY>28)triggerSnapEnter();
   return;
  }
  const H=pullH||Math.max(1,window.innerHeight);
  const deltaPx=e.deltaMode===1?e.deltaY*24:e.deltaMode===2?e.deltaY*H:e.deltaY;
  const maxStep=H*0.085;
  const step=Math.max(-maxStep,Math.min(maxStep,deltaPx*0.58));
  wheelRawPx=Math.max(0,Math.min(H*0.62,wheelRawPx+step));
  pullRawRatio=wheelRawPx/H;
  if(pullRawRatio>0.006){
   pullHintDismissed=true;
   pullState='pulling';
   const curved=rubberPullMap(pullRawRatio,H);
   pullTargetPeak=curved;
   pullTargetEdge=curved*0.32;
   pullApexXTarget=0.5;
   ensurePullLoop();
   clearTimeout(wheelIdleTimer);
   wheelIdleTimer=setTimeout(()=>{
    if(pullState!=='pulling')return;
    if(pullRawRatio>=PULL_THRESHOLD)triggerSnapEnter();
    else triggerReturnSpring();
   },150);
  }
 },{passive:false,signal:sig});
 window.addEventListener('keydown',e=>{
  if(pullState==='entered'||pullState==='snapping'||pullState==='closing')return;
  if(route()[0])return;
  if($('header.open')||$('#pop')?.open)return;
  if(e.key==='Enter'||e.key===' '){
   const tag=e.target?.tagName;
   if(tag==='BUTTON'||tag==='A'){
    if(e.target.classList?.contains('numerals')||e.target.id==='pullCue'){
     e.preventDefault();
     triggerSnapEnter();
    }
    return;
   }
   e.preventDefault();
   triggerSnapEnter();
  }
 },{signal:sig});
 window.addEventListener('resize',()=>{if(pullState!=='entered'){measurePull();drawPullFrame()}},{passive:true,signal:sig});
}
function initPullCurtain(){
 const curtain=$('#pullCurtain');
 if(!curtain)return;
 curtain.hidden=false;
 pullPeak=pullEdge=pullPeakV=pullEdgeV=pullTargetPeak=pullTargetEdge=pullRawRatio=wheelRawPx=0;
 pullApexX=pullApexXTarget=0.5;pullApexXV=0;
 pullState='idle';
 bindPullEvents();
 drawPullFrame();
}
function explore(){
 if(!$('#stream'))mountHomeStream(true);
 if($('#pullCurtain')&&!$('#pullCurtain').hidden){triggerSnapEnter();return}
 const stream=$('#stream');stream.focus({preventScroll:true});stream.scrollIntoView({behavior:playing?'smooth':'instant'})
}
function returnHome(){
 stopCarousel();
 if(route()[0]==='latest'){location.hash='#/';return}
 if(!$('#pullCurtain')){render();return}
 cancelPullFrame();
 detachPullListeners();
 const curtain=$('#pullCurtain');
 curtain.hidden=false;
 syncStreamLock(true);
 window.scrollTo({top:0,behavior:'instant'});
 if(reducedMotionPref()){
  initPullCurtain();
  $('.numerals')?.focus({preventScroll:true});
  return;
 }
 bindPullEvents();
 const H=pullH||Math.max(1,window.innerHeight||900);
 pullApexX=pullApexXTarget=0.5;pullApexXV=0;
 pullRawRatio=0;wheelRawPx=0;pullTargetPeak=0;pullTargetEdge=0;
 pullPeak=H*1.12;
 pullEdge=H*1.20;
 pullPeakV=0;pullEdgeV=0;
 pullState='closing';
 drawPullFrame();
 ensurePullLoop();
}
if(typeof addEventListener==='function'){
 addEventListener('scroll',()=>{
  const bar=document.querySelector('#readProgress span');
  if(!bar)return;
  const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
  bar.style.width=Math.min(100,Math.max(0,(scrollY/max)*100)).toFixed(1)+'%';
 },{passive:true});
}
