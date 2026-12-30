// People, Leadership, Editorial Team & Portrait Cropper
let pplState={loaded:false,loading:false,profiles:[],privates:{},groups:[],editingId:null,editingGroup:null,filterGroup:'all',cropModal:null};

// Council offices in the order of Article 3.2. Allow common variants in Studio.
const councilOffices=[/\bexecutive director\b|^ed$|^ceo$/, /\boperations?\b|\bgovernance\b/, /\bfinance\b/, /\bcommunity\b/, /\bwell ?being\b/, /\bprogram(?:me)?s?\b/];
function councilRank(role){
 const label=String(role||'').toLowerCase().replace(/[^a-z]+/g,' ').trim();
 const rank=councilOffices.findIndex(pattern=>pattern.test(label));
 return rank<0?councilOffices.length:rank;
}
function councilRole(p){return p.groupRoles?.council||p.role||''}

function activePublicProfilesFor(groupId){
 const base=peopleProfiles.filter(p=>p.active&&p.isPublic&&Array.isArray(p.groups)&&(p.groups.includes(groupId)||(groupId==='members'&&p.groups.includes('council'))));
 if(groupId==='editorial'){
  const map=new Map(base.map(p=>[p.id,p]));
  for(const c of (typeof seedsContributors!=='undefined'?seedsContributors:[])){
   if(c.active&&c.isPublic&&(!Array.isArray(c.groups)||c.groups.includes('editorial'))){
    map.set(c.id,c);
   }
  }
  return [...map.values()].sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99)||String(a.name||'').localeCompare(String(b.name||'')));
 }
 return base.sort((a,b)=>(groupId==='council'?councilRank(councilRole(a))-councilRank(councilRole(b)):0)
  ||(a.displayOrder||99)-(b.displayOrder||99)||String(a.name||'').localeCompare(String(b.name||'')))
}

function portraitImg(p,cls=''){
 const src=safeImage(p?.photo);
 if(src)return `<img class="${cls}" src="${esc(src)}" alt="${esc(p?.name||'Portrait')}" loading="lazy">`;
 const initials=String(p?.name||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]?.toUpperCase()||'').join('');
 return `<div class="portraitFallback ${cls}" aria-hidden="true">${esc(initials||'RW')}</div>`
}

function leadershipGrid(groupId,title,eyebrow,emptyText,toneClass='Milk'){
 const grp=peopleGroups.find(g=>g.id===groupId)||{name:title,description:''};
 const members=activePublicProfilesFor(groupId);
 const legacyCouncil=groupId==='council'?(settings.council||'').split('\n').filter(x=>x.trim()).map(x=>x.split('|')).sort((a,b)=>councilRank(a[1])-councilRank(b[1])):[];
 return `<section class="pad ${toneClass} leadershipPage${groupId==='council'?' councilPage':''}">
  <div class="mono">${esc(eyebrow)}</div>
  <h1>${esc(grp.name||title)}</h1>
  ${grp.description?`<p class="lead">${esc(grp.description)}</p>`:''}
  ${members.length?`<div class="portraitGrid">${members.map(p=>{
   if(groupId==='council')return councilCard(p);
   const role=(p.groupRoles&&p.groupRoles[groupId])||p.role||'';
   const bio=String(p.bio||'').trim();
   return `<article class="portraitCard reveal">
    <a href="#/people/${encodeURIComponent(p.id)}" class="portraitFrame">${portraitImg(p)}</a>
    <div class="portraitBody">
     ${role?`<div class="mono roleTag">${esc(role)}</div>`:''}
     <h2><a href="#/people/${encodeURIComponent(p.id)}">${esc(p.name)}</a></h2>
     ${p.designation||p.department?`<div class="metaLine">${esc([p.designation,p.department].filter(Boolean).join(' · '))}</div>`:''}
     ${bio?`<details class="bioToggle"><summary>Biography</summary><p>${esc(bio)}</p></details>`:''}
    </div>
   </article>`
  }).join('')}</div>`:legacyCouncil.length?`<div class="people">${legacyCouncil.map(([n,r])=>`<div class="resource"><h3>${esc(n.trim())}</h3><span>${esc(r?.trim())}</span></div>`).join('')}</div>`:`<p class="lead">${esc(emptyText)}</p>`}
  <div class="actions"><a class="pill" href="#/connect">Contact Rebirth</a>${groupId==='editorial'?'<a class="pill outline" href="#/seeds">Back to SEEDS</a>':''}</div>
 </section>`
}

function membersPage(){
 const members=activePublicProfilesFor('members').filter(p=>p.name);
 if(!activePublicProfilesFor('council').length){
  for(const line of (settings.council||'').split('\n')){
   const name=line.split('|')[0].trim();
   if(name&&!members.some(p=>p.name===name))members.push({name});
  }
 }
 const collator=new Intl.Collator('en-CA',{sensitivity:'base',ignorePunctuation:true});
 members.sort((a,b)=>collator.compare(a.name.trim(),b.name.trim()));
 return `<section class="pad Milk leadershipPage membersPage">
  <div class="mono">Worship / Fellowship / Community</div>
  <h1>Members</h1>
  ${members.length?`<div class="portraitGrid">${members.map(p=>`<article class="portraitCard">
   <div class="portraitFrame">${portraitImg(p)}</div>
   <div class="portraitBody"><h2>${esc(p.name)}</h2>${p.favoriteVerse?`<p class="memberVerse"><span>Favourite Bible verse</span>${esc(p.favoriteVerse)}</p>`:''}${p.funFact?`<p><span>Fun fact</span>${esc(p.funFact)}</p>`:''}</div>
  </article>`).join('')}</div>`:'<p>Member profiles are coming soon.</p>'}
  <div class="actions"><a class="pill" href="#/council">Meet the Council</a></div></section>`
}

function councilCard(p){
 const role=councilRole(p);
 return `<article class="councilCard reveal">
  <a href="#/people/${encodeURIComponent(p.id)}">
   <div class="portraitFrame" aria-hidden="true">${portraitImg(p)}</div>
   <div class="councilInfo">
    <h2>${esc(p.name)}</h2>
    ${role?`<div class="councilRole">${esc(role)}</div>`:''}
    <span class="councilLink">View profile <span aria-hidden="true">↗︎</span></span>
   </div>
  </a>
 </article>`;
}

function teamPage(){
 return leadershipGrid('council','Rebirth Worship Council','Rebirth Worship / Regina','Council profiles will appear here once published.','Milk')
}

function editorialTeamPage(){
 const team=activePublicProfilesFor('editorial').filter(p=>p.name&&!p.name.includes('@'));
 return `<section class="pad Plum leadershipPage">
  <a class="under" href="#/seeds">Back to SEEDS</a>
  <h1>SEEDS editorial team</h1>
  ${team.length?team.map(p=>`<article class="editorIntro"><h2>${esc(p.name)}</h2>${p.funFact?`<p>${esc(p.funFact)}</p>`:''}</article>`).join(''):'<p>Our editorial profiles are coming soon.</p>'}
 </section>`
}

function groupPage(groupId){
 if(groupId==='board'||groupId==='council')return teamPage();
 if(groupId==='members')return membersPage();
 if(groupId==='editorial')return editorialTeamPage();
 const grp=peopleGroups.find(g=>g.id===groupId);
 if(!grp||!grp.isPublic)return `<section class="pad Milk"><h1>Group not found.</h1><a href="#/" class="under">Back to Rebirth</a></section>`;
 return leadershipGrid(grp.id,grp.name,'Rebirth Worship / Leadership','Profiles for this group will appear here once published.','Milk')
}

function profilePage(id){
 const allContribs=typeof seedsContributors!=='undefined'?seedsContributors:[];
 const p=peopleProfiles.find(x=>x.id===id&&x.active&&x.isPublic)||allContribs.find(x=>x.id===id&&x.active&&x.isPublic);
 if(!p)return `<section class="pad Milk"><h1>Profile not found.</h1><a href="#/council" class="under">Back to Leadership</a></section>`;
 const links=(p.socialLinks||[]).filter(l=>https(l.url));
 const groupBadges=(p.groups||[]).map(gid=>{
  const g=peopleGroups.find(x=>x.id===gid);
  const r=(p.groupRoles&&p.groupRoles[gid])||p.role;
  return g?`${g.name}${r?' · '+r:''}`:'';
 }).filter(Boolean);
 const authored=seedsIssues.filter(x=>x.status==='published'&&(x.contributor?.profileId===p.id||slug(x.contributor?.name||x.author||'')===slug(p.name)));
 return `<section class="pad Milk split profileDetail">
  <div class="portraitLarge">${portraitImg(p)}</div>
  <div>
   <div class="mono">${esc([p.designation,p.department].filter(Boolean).join(' · ')||'Rebirth Worship')}</div>
   <h1>${esc(p.name)}</h1>
   ${p.role?`<p class="lead">${esc(p.role)}</p>`:''}
   ${groupBadges.length?`<div class="metaList">${groupBadges.map(b=>`<div class="mono">${esc(b)}</div>`).join('')}</div>`:''}
   ${p.appointmentDate?`<p class="mono">Appointed ${dt(p.appointmentDate)}</p>`:''}
   ${p.funFact?`<p>${esc(p.funFact)}</p>`:''}
   ${p.bio?`<p class="plain">${esc(p.bio)}</p>`:''}
   <div class="actions">
    ${p.publicEmail?`<a class="pill" href="mailto:${encodeURIComponent(p.publicEmail)}">${esc(p.publicEmail)}</a>`:''}
    ${p.publicPhone?`<a class="pill outline" href="tel:${esc(p.publicPhone.replace(/[^\d+]/g,''))}">${esc(p.publicPhone)}</a>`:''}
    ${links.map(l=>ext(l.url,l.label||'Profile','pill outline')).join('')}
   </div>
   ${authored.length?`<div class="profileWorks"><h2>SEEDS Contributions</h2>${authored.map(x=>`<a class="resource" href="#/seeds/${esc(x.id)}"><span>${esc(x.title)}</span><small>${month(x.date)}</small></a>`).join('')}</div>`:''}
  </div>
 </section>`
}

function contributorPage(key){
 const s=slug(decodeURIComponent(key||''));
 const allContribs=typeof seedsContributors!=='undefined'?seedsContributors:[];
 const prof=allContribs.find(p=>p.active&&p.isPublic&&(p.id===s||slug(p.name)===s))||peopleProfiles.find(p=>p.active&&p.isPublic&&(p.id===s||slug(p.name)===s));
 const authored=seedsIssues.filter(x=>x.status==='published'&&(x.contributor?.profileId===s||slug(x.contributor?.name||x.author||'')===s));
 if(!prof&&!authored.length)return `<section class="pad Milk"><h1>Contributor not found.</h1><a href="#/seeds" class="under">All SEEDS issues</a></section>`;
 const first=authored[0]?.contributor||{};
 const name=prof?.name||first.name||authored[0]?.author||'Contributor';
 const bio=prof?.bio||first.bio||'';
 const photo=prof?.photo||first.photo||'';
 const links=(prof?.socialLinks||first.socialLinks||[]).filter(l=>https(l.url));
 return `<section class="pad Milk profileDetail">
  <div class="split">
   <div class="portraitLarge">${portraitImg({name,photo})}</div>
   <div>
    <div class="mono">SEEDS Contributor</div>
    <h1>${esc(name)}</h1>
    ${bio?`<p class="plain">${esc(bio)}</p>`:''}
    <div class="actions">${links.map(l=>ext(l.url,l.label||'Link','pill outline')).join('')}<a class="pill" href="#/seeds">Browse SEEDS</a></div>
   </div>
  </div>
  ${authored.length?`<div class="profileWorks"><h2>Published in SEEDS</h2>${authored.map(x=>issueRow(x)).join('')}</div>`:''}
 </section>`
}

// Studio: People & Leadership Management
async function loadPeopleAdmin(force=false){
 if((pplState.loaded&&!force)||pplState.loading||!DB.allowed())return;
 pplState.loading=true;
 try{
  const res=await SEEDS_DB.loadAllAdmin();
  pplState.profiles=res.profiles;
  pplState.privates=res.privates;
  pplState.groups=res.groups;
  pplState.loaded=true;
 }catch(e){notify(errorMsg(e))}finally{pplState.loading=false;if(isStudio())render()}
}

function peopleStudioTab(){
 if(!pplState.loaded){loadPeopleAdmin();return '<p id="loading">Loading People &amp; Leadership…</p>'}
 if(pplState.editingGroup)return groupEditorForm();
 if(pplState.editingId!==null)return personEditorForm();
 const grpOpts=[['all','All groups'],...pplState.groups.map(g=>[g.id,g.name])];
 const list=pplState.profiles
  .filter(p=>pplState.filterGroup==='all'||(p.groups||[]).includes(pplState.filterGroup)||(pplState.filterGroup==='members'&&p.groups?.includes('council')))
  .sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
 return `<div class="toolbar"><h3>People &amp; Leadership</h3><div class="actions"><button class="pill outline" onclick="editGroupModal()">Manage groups</button><button class="pill" onclick="startPersonEdit('')">New profile</button></div></div>
  <p>For Council, add a portrait, name, short biography and the office led. Council members appear automatically in Members. For other members, add a portrait, name, favourite Bible verse and fun fact.</p>
  <div class="search">
   <select aria-label="Filter by group" onchange="pplState.filterGroup=this.value;render()">${grpOpts.map(([id,name])=>`<option value="${esc(id)}" ${pplState.filterGroup===id?'selected':''}>${esc(name)}</option>`).join('')}</select>
   <span class="mono">${list.length} profile${list.length===1?'':'s'} · Emails and phone numbers stay private by default</span>
  </div>
  ${list.map((p,idx)=>`<div class="entry">
   <div class="entryMini">${portraitImg(p,'miniPortrait')}<div><strong>${esc(p.name)}</strong><small>${esc(p.role||'Member')} · ${(p.groups||[]).map(gid=>pplState.groups.find(g=>g.id===gid)?.name||gid).join(', ')||'Unassigned'} · ${p.active?'Active':'Inactive'} · ${p.isPublic?'Public':'Private'}</small></div></div>
   <div class="actions">
    <button type="button" class="under" onclick="movePersonOrder('${esc(p.id)}',-1)" ${idx===0?'disabled':''}>Up</button>
    <button type="button" class="under" onclick="movePersonOrder('${esc(p.id)}',1)" ${idx===list.length-1?'disabled':''}>Down</button>
    <button type="button" class="under" onclick="startPersonEdit('${esc(p.id)}')">Edit</button>
    <button type="button" class="under" onclick="removePersonProfile('${esc(p.id)}')">Remove</button>
   </div>
  </div>`).join('')||'<p>No profiles yet. Add members, Council members, editorial team or worship team profiles here.</p>'}`
}

function startPersonEdit(id){
 pplState.editingId=id||'';
 render()
}

function personEditorForm(){
 const existing=pplState.editingId?pplState.profiles.find(p=>p.id===pplState.editingId):null;
 const priv=existing?(pplState.privates[existing.id]||{}):{};
 const p=existing||{id:'',name:'',photo:'',role:'',department:'',designation:'',bio:'',socialLinks:[],groups:pplState.filterGroup==='all'?[]:[pplState.filterGroup],groupRoles:{},appointmentDate:'',displayOrder:pplState.profiles.length+1,active:true,isPublic:true};
 const linksText=(p.socialLinks||[]).map(l=>(l.label||'Link')+' | '+l.url).join('\n');
 return `<form id="personForm" onsubmit="event.preventDefault();savePersonProfile()">
  <div class="toolbar"><h3>${existing?'Edit':'New'} profile</h3><button type="button" class="under" onclick="pplState.editingId=null;render()">Back to list</button></div>
  <div class="importBox">
   <div class="portraitEditRow">
    <div id="personPhotoPreview" class="portraitBox">${portraitImg(p)}</div>
    <div>
     <label>Upload portrait photograph (JPEG, PNG or WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onchange="openPortraitCropper(this,'personPhotoPreview','personPhotoUrl')"></label>
     <label>Or portrait HTTPS link<input id="personPhotoUrl" name="photo" type="url" value="${esc(p.photo||'')}" oninput="updatePhotoPreview('personPhotoPreview',this.value)"></label>
     <button type="button" class="under" onclick="clearPortraitField('personPhotoPreview','personPhotoUrl')">Remove photograph</button>
    </div>
   </div>
  </div>
  <div class="fields">
   <label>Full name<input name="name" required maxlength="140" value="${esc(p.name)}"></label>
   <label>Primary position or role (optional)<input name="role" maxlength="140" value="${esc(p.role)}"></label>
   <label>Department<input name="department" maxlength="120" value="${esc(p.department)}"></label>
   <label>Professional designation<input name="designation" maxlength="120" value="${esc(p.designation)}"></label>
   <input type="hidden" name="appointmentDate" value="${esc(p.appointmentDate||'')}">
   <label>Display order<input name="displayOrder" type="number" min="1" max="999" value="${esc(p.displayOrder||1)}"></label>
   <label>Short biography (required for Council)<textarea name="bio" maxlength="2500">${esc(p.bio)}</textarea></label>
   <label>Favourite Bible verse or reference<textarea name="favoriteVerse" maxlength="500" placeholder="John 12:24">${esc(p.favoriteVerse||'')}</textarea></label>
   <label>Fun fact<textarea name="funFact" maxlength="240" placeholder="One thing you’d like to share">${esc(p.funFact||'')}</textarea></label>
   <label>Social media links (one per line: Label | https://...)<textarea name="socialLinks" maxlength="1500">${esc(linksText)}</textarea></label>
  </div>
  <fieldset class="groupBox"><legend>Group memberships &amp; role per group (one profile can join multiple groups)</legend>
   ${pplState.groups.map(g=>{
    const checked=(p.groups||[]).includes(g.id);
    const gRole=(p.groupRoles&&p.groupRoles[g.id])||(checked&&g.id==='council'?p.role:'');
    if(g.id==='members')return `<label class="agree"><input type="checkbox" name="grp_members" ${checked?'checked':''}> Members · Already included if on Council</label>`;
    const isEd=g.id==='editorial';
    return `<div class="groupAssignRow">
     <label class="agree"><input type="checkbox" name="grp_${esc(g.id)}" ${checked?'checked':''}> ${esc(g.name)}</label>
     <input aria-label="${g.id==='council'?'Office led':'Role in '+esc(g.name)}" name="grole_${esc(g.id)}" placeholder="${g.id==='council'?'Office led (required)':isEd?'Editorial role (e.g. Editor-in-Chief)':'Role in '+esc(g.name)}" value="${esc(gRole)}" list="${isEd?'edRoleList':''}">
    </div>`
   }).join('')}
   <datalist id="edRoleList">${SEEDS_DEFAULTS.EDITORIAL_ROLES.map(r=>`<option value="${esc(r)}">`).join('')}</datalist>
  </fieldset>
  <fieldset class="groupBox"><legend>Private contact details (stored privately unless toggled public)</legend>
   <div class="fields">
    <div><label>Email address<input name="email" type="email" maxlength="180" value="${esc(priv.email||'')}"></label><label class="agree"><input type="checkbox" name="showEmail" ${priv.showEmail?'checked':''}> Show email publicly on profile</label></div>
    <div><label>Telephone number<input name="phone" type="tel" maxlength="40" value="${esc(priv.phone||'')}"></label><label class="agree"><input type="checkbox" name="showPhone" ${priv.showPhone?'checked':''}> Show telephone publicly on profile</label></div>
   </div>
  </fieldset>
  <div class="toolbar">
   <label class="agree"><input type="checkbox" name="active" ${p.active?'checked':''}> Active member</label>
   <label class="agree"><input type="checkbox" name="isPublic" ${p.isPublic?'checked':''}> Show on public pages with permission</label>
  </div>
  <div class="actions"><button class="pill">Save profile</button><button type="button" class="under" onclick="pplState.editingId=null;render()">Cancel</button></div>
  <p class="feedback" role="alert"></p>
 </form>`
}

async function savePersonProfile(){
 const f=$('#personForm');if(!f||!f.reportValidity())return;
 const fd=new FormData(f);
 const name=String(fd.get('name')||'').trim();
 const id=pplState.editingId||(slug(name)||'member')+'-'+Date.now().toString(36).slice(-4);
 const photoVal=String(f.dataset.uploadedPhoto||fd.get('photo')||'').trim();
 const photo=safeImage(photoVal);
 if(photoVal&&!photo){notify('Enter a valid HTTPS image URL or upload a JPEG/PNG/WebP image.');return}
 const groups=[],groupRoles={};
 for(const g of pplState.groups){
  if(fd.get('grp_'+g.id)){
   groups.push(g.id);
   const r=String(fd.get('grole_'+g.id)||'').trim();
   if(r)groupRoles[g.id]=r;
  }
 }
 const favoriteVerse=String(fd.get('favoriteVerse')||'').trim();
 const funFact=String(fd.get('funFact')||'').trim();
 if(!name)return notify('Enter a name.');
 if(fd.get('active')&&fd.get('isPublic')){
  if((groups.includes('members')||groups.includes('council'))&&!photo)return notify('Add a portrait before publishing.');
  if(groups.includes('members')&&!groups.includes('council')&&(!favoriteVerse||!funFact))return notify('Add a favourite Bible verse and a fun fact.');
  if(groups.includes('council')&&(!groupRoles.council||!String(fd.get('bio')||'').trim()))return notify('Enter the office led in the Council row and a short biography.');
 }
 const socialLinks=String(fd.get('socialLinks')||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
  const parts=l.split('|');
  const url=parts.length>1?https(parts.slice(1).join('|').trim()):https(parts[0]);
  const label=parts.length>1?parts[0].trim():'Profile';
  return url?{label:label.slice(0,40),url}:null
 }).filter(Boolean);
 const pub={
  id,name,photo,funFact,favoriteVerse,
  role:String(fd.get('role')||'').trim(),
  department:String(fd.get('department')||'').trim(),
  designation:String(fd.get('designation')||'').trim(),
  bio:String(fd.get('bio')||'').trim(),
  socialLinks,groups,groupRoles,
  appointmentDate:String(fd.get('appointmentDate')||'').trim(),
  displayOrder:Math.max(1,Number(fd.get('displayOrder')||1)),
  active:Boolean(fd.get('active')),
  isPublic:Boolean(fd.get('isPublic'))
 };
 const priv={
  email:String(fd.get('email')||'').trim(),
  phone:String(fd.get('phone')||'').trim(),
  showEmail:Boolean(fd.get('showEmail')),
  showPhone:Boolean(fd.get('showPhone'))
 };
 try{
  await SEEDS_DB.savePerson(pub,priv);
  await loadPeopleAdmin(true);
  pplState.editingId=null;render();notify('Profile saved.')
 }catch(e){notify(errorMsg(e))}
}

async function movePersonOrder(id,delta){
 const list=[...pplState.profiles].sort((a,b)=>(a.displayOrder||99)-(b.displayOrder||99));
 const i=list.findIndex(p=>p.id===id),j=i+delta;
 if(i<0||j<0||j>=list.length)return;
 [list[i],list[j]]=[list[j],list[i]];
 try{
  for(let idx=0;idx<list.length;idx++){
   if(list[idx].displayOrder!==idx+1){
    list[idx].displayOrder=idx+1;
    await SEEDS_DB.savePerson(list[idx],pplState.privates[list[idx].id]||{});
   }
  }
  await loadPeopleAdmin(true);render();notify('Order updated.')
 }catch(e){notify(errorMsg(e))}
}

async function removePersonProfile(id){
 if(!confirm('Remove this person profile permanently?'))return;
 try{await SEEDS_DB.deletePerson(id);await loadPeopleAdmin(true);render();notify('Profile removed.')}catch(e){notify(errorMsg(e))}
}

function editGroupModal(){pplState.editingGroup=true;render()}
function groupEditorForm(){
 return `<div><div class="toolbar"><h3>Leadership &amp; Team Groups</h3><button type="button" class="under" onclick="pplState.editingGroup=false;render()">Done</button></div>
  ${pplState.groups.map(g=>`<div class="entry"><div><strong>${esc(g.name)}</strong><small>${esc(g.description||'')} · ${g.isPublic?'Public page':'Private group'}</small></div>${g.isBuiltIn?'<span class="mono">Core group</span>':`<button class="under" onclick="deleteCustomGroup('${esc(g.id)}')">Delete</button>`}</div>`).join('')}
  <form id="groupForm" class="importBox" onsubmit="event.preventDefault();createCustomGroup()">
   <h4>Add custom group</h4>
   <div class="fields">
    <label>Group name<input name="name" required maxlength="80" placeholder="e.g. Prayer Team"></label>
    <label>Display order<input name="displayOrder" type="number" min="1" max="99" value="${pplState.groups.length+1}"></label>
    <label>Description<textarea name="description" maxlength="300"></textarea></label>
   </div>
   <label class="agree"><input type="checkbox" name="isPublic" checked> Publicly visible page</label>
   <button class="pill">Add group</button>
  </form></div>`
}
async function createCustomGroup(){
 const fd=new FormData($('#groupForm'));
 const name=String(fd.get('name')||'').trim();
 const id=slug(name)||'group-'+Date.now().toString(36);
 const grp={id,name,slug:id,description:String(fd.get('description')||'').trim(),displayOrder:Number(fd.get('displayOrder')||10),isPublic:Boolean(fd.get('isPublic')),isBuiltIn:false};
 try{await SEEDS_DB.saveGroup(grp);await loadPeopleAdmin(true);render();notify('Group created.')}catch(e){notify(errorMsg(e))}
}
async function deleteCustomGroup(id){
 if(!confirm('Delete this custom group?'))return;
 try{await SEEDS_DB.deleteGroup(id);await loadPeopleAdmin(true);render();notify('Group deleted.')}catch(e){notify(errorMsg(e))}
}

// Interactive portrait crop / zoom / reposition modal
let cropCtx={img:null,zoom:1,x:0,y:0,previewId:'',urlId:'',onDone:null};
async function openPortraitCropper(el,previewId,urlId,onDone=null){
 const file=el.files?.[0];if(!file)return;
 try{
  if(file.size>10000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 10 MB.');
  const img=await createImageBitmap(file);
  cropCtx={img,zoom:1,x:0,y:0,previewId,urlId,onDone};
  pop(`<div class="cropDialog"><h2>Position portrait</h2>
   <canvas id="cropCanvas" width="360" height="420"></canvas>
   <div class="cropControls">
    <label>Zoom <input type="range" min="1" max="2.8" step="0.05" value="1" oninput="cropCtx.zoom=+this.value;drawCrop()"></label>
    <label>Horizontal <input type="range" min="-1" max="1" step="0.02" value="0" oninput="cropCtx.x=+this.value;drawCrop()"></label>
    <label>Vertical <input type="range" min="-1" max="1" step="0.02" value="0" oninput="cropCtx.y=+this.value;drawCrop()"></label>
   </div>
   <div class="actions"><button type="button" class="pill" onclick="applyPortraitCrop()">Use portrait</button><button type="button" class="under" onclick="$('#pop').close()">Cancel</button></div>
  </div>`);
  drawCrop();
 }catch(e){notify(e.message)}finally{el.value=''}
}
function drawCrop(){
 const c=$('#cropCanvas');if(!c||!cropCtx.img)return;
 const g=c.getContext('2d'),w=c.width,h=c.height,im=cropCtx.img;
 g.fillStyle='#fcf3e4';g.fillRect(0,0,w,h);
 const baseScale=Math.max(w/im.width,h/im.height)*cropCtx.zoom;
 const dw=im.width*baseScale,dh=im.height*baseScale;
 const maxX=Math.max(0,(dw-w)/2),maxY=Math.max(0,(dh-h)/2);
 const dx=(w-dw)/2+cropCtx.x*maxX,dy=(h-dh)/2+cropCtx.y*maxY;
 g.drawImage(im,dx,dy,dw,dh);
}
function applyPortraitCrop(){
 const c=$('#cropCanvas');if(!c)return;
 const out=document.createElement('canvas');out.width=420;out.height=490;
 const og=out.getContext('2d');og.drawImage(c,0,0,420,490);
 let data=out.toDataURL('image/jpeg',.8);
 if(data.length>110000)data=out.toDataURL('image/jpeg',.64);
 cropCtx.img?.close?.();
 if(cropCtx.previewId&&$('#'+cropCtx.previewId))$('#'+cropCtx.previewId).innerHTML=`<img src="${data}" alt="Portrait preview">`;
 if(cropCtx.urlId&&$('#'+cropCtx.urlId)){$('#'+cropCtx.urlId).value='';$('#'+cropCtx.urlId).closest('form').dataset.uploadedPhoto=data}
 if(cropCtx.onDone)cropCtx.onDone(data);
 $('#pop').close();
}
function updatePhotoPreview(previewId,val){
 const el=$('#'+previewId);if(!el)return;
 const f=el.closest('form');if(f)delete f.dataset.uploadedPhoto;
 const u=https(val);
 el.innerHTML=u?`<img src="${esc(u)}" alt="Portrait preview">`:'<div class="portraitFallback">RW</div>';
}
function clearPortraitField(previewId,urlId){
 const inp=$('#'+urlId);if(inp){inp.value='';if(inp.closest('form'))delete inp.closest('form').dataset.uploadedPhoto}
 updatePhotoPreview(previewId,'')
}
