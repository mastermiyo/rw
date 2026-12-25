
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
const route=()=>location.hash.slice(2).split('/');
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
 const upcoming=sorted('gatherings').filter(x=>x.date>=today()).reverse(),past=sorted('gatherings').filter(x=>x.date<today());
 function card(x,old=false){return `<div class="event split reveal"><div class="poster ${tone(x.tone)}">${lines(2)}<span>${esc(x.title)}</span><small class="mono">${esc(x.subtitle)}</small></div><div><div class="mono">${old?'Past gathering':dt(x.date,{weekday:'long'})}</div><h3>${dt(x.date)}</h3><p>${esc(time(x.time))} · Regina time<br>${esc(x.venue)}</p><p>${esc(x.note)}</p>${old?'':`<div class="actions">${ext(x.url,'Register','pill')}<button class="pill outline" onclick="calendar('${x.id}')">Add to calendar</button>${ext('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.venue),'Map','under')}</div>`}</div></div>`}
 return `<section class="pad Plum">${heading('In person','Gatherings.','gatherings','All dates',short)}
 ${upcoming.length?upcoming.slice(0,short?1:upcoming.length).map(x=>card(x)).join(''):'<p class="lead">Join us in Regina. We’ll share our next date here and in SEEDS.</p><a class="under" href="#/subscribe">Get the monthly letter</a>'}
 ${!short&&past.length?'<h2>Past gatherings.</h2>'+past.map(x=>card(x,true)).join(''):''}</section>`
}
function calendar(id){
 const x=edition.gatherings.find(v=>v.id===id);
 const clean=s=>s.replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/[\r\n]+/g,'\\n');
 const utc=d=>d.toISOString().replaceAll('-','').replaceAll(':','').slice(0,15)+'Z';
 saveFile(id+'.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rebirth Worship//EN','BEGIN:VEVENT','UID:'+id+'@rebirth.worship','DTSTAMP:'+utc(new Date()),'DTSTART:'+utc(new Date(x.date+'T'+x.time+':00-06:00')),'SUMMARY:'+clean(x.title),'LOCATION:'+clean(x.venue),'DESCRIPTION:'+clean(x.note||''),'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')
}
function issueRow(x){
 return `<a data-find="${esc([x.title,x.author,x.reference,x.summary,month(x.date)].join(' '))}" data-kind="${x.date.slice(0,4)}" href="#/seeds/${x.id}" class="issue reveal"><div class="mono">${month(x.date)}</div><div><h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p><span>${esc(x.author)}</span></div><span class="mono">${esc(x.reference)}</span></a>`
}
function seeds(short){
 const a=sorted('seeds'),x=a[0];
 return `<section class="pad seedIntro Plum"><div class="seedHead">${mast()}<div><p>${esc(settings.news)}</p><a href="#/subscribe" class="pill">${mailIcon} Subscribe</a></div></div>
 ${x?`<a href="#/seeds/${x.id}" class="feature ${tone(x.tone)} reveal"><div>${lines(2)}</div><div><div class="mono">${month(x.date)} &nbsp; / &nbsp; ${esc(x.reference)}</div><${short?'h2':'h1'}>${esc(x.title)}</${short?'h2':'h1'}><p>${esc(x.summary)}</p><span class="under">Read the letter</span></div></a>`:''}
 ${short?'<a class="under more" href="#/seeds">Browse SEEDS</a>':''}</section>
 ${short||!a.length?'':`<section class="pad Milk"><h2>The archive.</h2>${search('seeds','Search by title, writer or passage')}${a.map(issueRow).join('')}</section>`}`
}
function read(x,sample=false){
 const txt=letterMarkup(x.html),minutes=Math.max(1,Math.round(txt.replace(/<[^>]*>/g,'').split(/\s+/).length/205));
 const arr=sorted('seeds'),other=arr[(arr.findIndex(v=>v.id===x.id)+1)%arr.length];
 return `<article class="Milk"><div class="readHead ${tone(x.tone)}"><a href="#/seeds">${mast()}</a><div class="mono">${month(x.date)} &nbsp; / &nbsp; ${esc(x.reference)}</div><h1>${esc(x.title)}</h1><div>By ${esc(x.author)} &nbsp; · &nbsp; ${minutes} min read</div></div><div class="prose">${txt}<div class="endMark">${mark('Symbol')}</div>${sample?'':`<div class="actions"><a href="#/seeds" class="under">All issues</a><button class="under" onclick="copyLink()">Copy link</button><button class="under" onclick="window.print()">Print</button></div>`}</div></article>${!sample&&other&&other.id!==x.id?`<section class="pad Lilac"><div class="mono">Keep reading</div>${issueRow(other)}</section>`:''}`
}
async function copyLink(){try{await navigator.clipboard.writeText(location.href);notify('Link copied.')}catch{prompt('Copy the link',location.href)}}
function about(short){
 return `<section class="pad split Orange story"><div>${art.number}</div><div><div class="mono">${esc(settings.eyebrow)} &nbsp; / &nbsp; Regina, SK</div><${short?'h2':'h1'}>About us.</${short?'h2':'h1'}><p class="lead">${esc(settings.intro)}</p>${short?'<a href="#/about" class="under">About Rebirth</a>':`<p class="plain">${esc(settings.about)}</p><a class="pill" href="#/connect">Get in touch</a>`}</div></section>`
}
function contact(){
 return `<section class="pad Milk"><div class="mono">Contact · Regina, SK</div><h1>Get in touch.</h1><p class="lead">For invitations, questions about a gathering or a note to the SEEDS editors, write to us.</p><a class="under" href="mailto:${encodeURIComponent(settings.email).replace('%40','@')}">${esc(settings.email)}</a><div class="actions">${ext(settings.social,settings.socialLabel,'pill outline')}<a class="pill" href="#/subscribe">SEEDS</a></div></section>`
}
function subscribe(){
 const canSend=!demo&&!preview&&MAIL&&ready;
 return `<section class="pad subscribe Plum split"><div>${mast()}<p class="lead">${esc(settings.news)}</p><a class="under" href="#/seeds">Read the archive</a></div>
 <div><h1>In your inbox.</h1>${canSend?`<form action="${esc(CONFIG.newsletter)}" method="post" target="_blank" rel="noopener noreferrer"><input type="hidden" name="action" value="subscribe"><label>Email address<input type="email" name="email" autocomplete="email" required maxlength="180" placeholder="you@example.com"></label><label class="trap" aria-hidden="true">Leave blank<input name="website" tabindex="-1" autocomplete="off"></label><label class="agree"><input type="checkbox" name="consent" value="yes" required>Yes, send me SEEDS by Rebirth Worship each month. I can unsubscribe at any time.</label><button class="pill">${mailIcon} Request confirmation</button><p>Google will open a receipt in a new tab. Confirm your address from the email to join.</p></form>`:`<p>${demo||preview?'Preview only. Email signup opens once the mailing service is connected.':'Subscriptions are paused. You can still read our letters online.'}</p><a class="pill" href="#/connect">Contact Rebirth</a>`}<p><a class="under" href="#/privacy">How we handle your email</a></p></div></section>`
}
function privacy(){return `<section class="pad Milk"><div class="prose"><h1>Privacy.</h1><p>Rebirth Worship uses your email address to confirm your request and send SEEDS. A private Google Sheet stores your address, confirmation dates, subscription status and a delivery record. Our mailing script runs on Google Apps Script. We send letters individually and use no tracking pixels.</p><p>Use the unsubscribe link in any issue to stop delivery. We retain a record to prevent repeat sends. To request a correction or deletion, <a href="#/connect">write to us</a>. A signup request alone does not add you to our active list.</p><p>Our site uses Firebase for hosting, published content and the editor’s Google session. Listening links and maps open other services with their own privacy practices.</p></div></section>`}
const pages={music,gatherings,seeds,about,subscribe,connect:contact,privacy,identity,mission:valuesPage,council:teamPage,watch:watchPage};


function render(){
 let [k,id]=route();const enter=k==='latest';k=enter?'':k||'';$('#stream')?.remove();
 if(!isStudio()&&k==='main')k='';
 if(k==='studio')preview=false;
 edition=preview&&draft?draft:live;settings=edition.settings;
 const studio=k==='studio';
 $('body').className=(settings.theme==='Dusk'?'dusk ':'')+(studio?'studio':'');
 $('#banner').innerHTML=preview?'<div class="review">Draft preview <a class="under" href="#/studio">Back to Studio</a></div>':settings.announcement&&!studio?'<div class="review">'+esc(settings.announcement)+'</div>':'';
 navigation(k);
 document.body.style.setProperty('--banner',$('#banner').offsetHeight+'px');
 if($('#pop').open)$('#pop').close();
 const obj=['music','seeds'].includes(k)&&id?edition[k].find(x=>x.id===id):null;
 const missing='<section class="pad Milk"><h1>Page not found.</h1><a href="#/" class="under">Back to Rebirth</a></section>';
 const html=studio?studioPage():!k?home():id?obj?k==='music'?release(obj):read(obj):missing:Object.hasOwn(pages,k)?pages[k](false):missing;
 document.title=(obj?.title||settings.labels[k]||(k?k[0].toUpperCase()+k.slice(1):''))+(k?' | ':'')+'Rebirth Worship';
 $('main').innerHTML=html;
 setMotion();cancelAnimationFrame(raf);
 if(!studio&&playing){
 const obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}}),{threshold:.03});
 all('.reveal,.heading').forEach(el=>{el.classList.add('waiting');obs.observe(el)})
 }
 window.scrollTo({top:0,behavior:'instant'});$('main').focus({preventScroll:true});if(enter){history.replaceState(null,'','#/');explore()}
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
 $('meta[name="theme-color"]').content=bg;
 all('.chips button').forEach((el,n)=>el.setAttribute('aria-pressed',n===i));
 try{localStorage.setItem('rw-last',i)}catch{}
}
function home(){
 return `<section class="opening">
 <a href="#/latest" class="numerals" title="Explore the latest" aria-label="1224. Explore the latest" onclick="event.preventDefault();explore()">${art.number}</a>
 <div class="baseline"><a href="#/about" class="passage">${esc(settings.headline)}</a>
 <h1>${esc(settings.tagline)}</h1>
 <div class="chips" aria-label="Colour themes">${palette.map(([name,bg],i)=>`<button aria-label="${name}" title="${name}" aria-pressed="${i===choice}" onclick="paint(${i})" style="--chip:${bg}"></button>`).join('')}</div></div></section>`
}
function mast(){return `<div class="seedmark" role="img" aria-label="SEEDS by Rebirth Worship">${settings.masthead==='Old English'?art.english:art.varsity}<div>by ${art.by}</div></div>`}
function navigation(k){
 $("main").inert=false;$("footer").inert=false;
 const root=!k;
 document.body.classList.toggle('front',root);
 document.body.classList.toggle('journal',['seeds','subscribe'].includes(k));
 let pinned=palette.findIndex(v=>v[0]===settings.theme);
 if(root)paint(pinned<0?choice:pinned);
 const links=settings.nav.filter(n=>!settings.hidden.includes(n)&&(!['music','gatherings'].includes(n)||edition[n].length)).map(n=>[n,settings.labels[n]]);
 const menu=[['','Home'],['latest','Latest'],...links,...(videoInfo()?[['watch','YouTube']]:[]),['council','Council'],['mission','Mission & Vision'],['identity','Visual identity'],['connect','Contact']];
 $('header').className='top';
 $('header').innerHTML=`<a class="signature" href="#/" aria-label="Rebirth Worship home">${art.logo}</a>
 <span class="place">Regina, SK &nbsp; / &nbsp; <time></time></span>
 <div class="switches"><a href="#/seeds">SEEDS ↗︎</a><button id="burger" onclick="toggleNav()" aria-expanded="false" aria-controls="panel">Menu <i></i></button></div>
 <nav id="panel" hidden>${menu.map(([n,t])=>`<a href="#/${n}" ${k===n?'aria-current="page"':''}>${esc(t)} <span>↗</span></a>`).join('')}<div class="minor"><a href="#/studio">Studio</a><a href="#/privacy">Privacy</a></div></nav>`;
 clock();
 $('footer').innerHTML=root?'':`<a class="signature" href="#/">${art.logo}</a><a href="#/identity">Visual identity</a><a href="#/connect">Contact</a><a href="#/privacy">Privacy</a><a href="#/studio">Studio</a>`;
}
function clock(){let t=$('.place time');if(t)t.textContent=new Date().toLocaleTimeString('en-CA',{hour12:false,timeZone:'America/Regina'})}
setInterval(clock,1000);
function toggleNav(){
 const on=$('header').classList.toggle('open');
 $('#burger').setAttribute('aria-expanded',on);$('#burger').innerHTML=(on?'Close':'Menu')+' <i></i>';
 $('#panel').hidden=!on;
 $('main').inert=on;$('footer').inert=on;
 if(!on)$('#burger').focus()
}
function identity(){
 if(!DB.allowed()){
  return `<section class="pad Milk people"><div class="mono">Rebirth Worship / Private</div><h1>Visual identity</h1><p class="lead">Sign in with the Rebirth Worship Google account to access the visual identity manual, marks and typefaces.</p>${problem?'<p>'+esc(problem)+'</p>':''}<button class="pill" onclick="signIn()" ${ready?'':'disabled'}>${demo?'Open practice Studio':'Sign in with Google'}</button></section>`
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
function teamPage(){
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
function explore(){
 if(!$('#stream')){
 const tracks=sorted('music'),x=tracks[0],v=videoInfo(),letter=sorted('seeds')[0];
 $('main').insertAdjacentHTML('afterend',`<div id="stream" tabindex="-1">
 <section class="creed"><div class="mono">Rebirth Worship &nbsp; / &nbsp; Regina, SK</div><h2><span>Worship.</span><span>Fellowship.</span><span>Community.</span></h2></section>
 ${x||v?`<section class="newest Milk">${x?`<a href="#/music/${x.id}" class="featureSong">${cover(x)}<div><div class="mono">Latest release / ${esc(x.type)}</div><h2>${esc(x.title)}</h2><p>${esc(x.artist)}</p><span class="under">Listen ↗︎</span></div></a>`:''}
 ${v?`<a href="${esc(https(v.video))}" target="_blank" rel="noopener" class="film"><small class="mono">▶ Latest on YouTube</small><span>${esc(v.title)} ↗︎</span></a>`:''}</section>`:''}
 <section class="journalRow Plum"><a href="#/seeds">${mast()}</a><div><div class="mono">${letter?month(letter.date):'Our monthly letter'}</div>
 ${letter?`<h2>${esc(letter.title)}</h2><p>By ${esc(letter.author)}</p><a class="under" href="#/seeds/${letter.id}">Read the letter ↗︎</a>`:`<p>${esc(settings.news)}</p><a class="under" href="#/seeds">Explore SEEDS ↗︎</a>`}</div></section>
 ${tracks.length?`<section class="rack Milk"><div class="resource"><a href="#/music">All music ↗︎</a><div><button aria-label="Previous song" onclick="stepSong(-1)">↑</button><button aria-label="Next song" onclick="stepSong(1)">↓</button></div></div>
 <div class="sleeves" tabindex="0" aria-label="Scroll through releases">${tracks.map((t,i)=>`<a class="sleeve" href="#/music/${t.id}">${cover(t)}<div><div class="mono">${String(i+1).padStart(2,'0')} / ${String(tracks.length).padStart(2,'0')}</div><h2>${esc(t.title)}</h2><p>${esc(t.artist)}</p></div></a>`).join('')}</div></section>`:''}
 <div class="endbar"><a href="#/connect">Contact ↗︎</a><button onclick="returnHome()">Back to 1224 ↑</button></div></div>`);
 const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('arrived');obs.unobserve(e.target)}}));
 all('#stream section').forEach(s=>obs.observe(s))
 }
 const stream=$('#stream');stream.focus({preventScroll:true});stream.scrollIntoView({behavior:playing?'smooth':'instant'})
}
function returnHome(){
 if(route()[0]==='latest')location.hash='#/';
 else{window.scrollTo({top:0,behavior:'instant'});$('#stream')?.remove();$('.numerals').focus({preventScroll:true})}
}
function stepSong(n){const e=$('.sleeves');e.scrollBy({top:e.clientHeight*n,behavior:playing?'smooth':'instant'})}
