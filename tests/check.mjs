import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=p=>fs.readFileSync(p,'utf8');
const js=['config','content','samples','letters','data','art','site','library','studio','start'].map(x=>read('public/'+x+'.js'));
new vm.Script(js.join('\n'));
const ctx=vm.createContext({URL,TextEncoder,matchMedia:()=>({matches:false}),setInterval(){},localStorage:{getItem:()=>2},document:{}});
vm.runInContext(js.slice(0,-1).join('\n'),ctx);
const run=s=>vm.runInContext(s,ctx);
assert(run('valid(BASE)&&!BASE.music.length&&!BASE.seeds.length&&!BASE.gatherings.length'));
assert(run('palette.length===6&&choice!==2'));
assert(run("settings=BASE.settings;home().includes(art.number)&&mast().includes(art.varsity)"));
assert(run("settings.masthead='Old English';mast().includes(art.english)"));
for(const f of run('files'))assert(fs.statSync('public/'+f).size>0);
assert(read('firestore.rules').includes(run('OWNER')));
const rules=read('firestore.rules');
const gs=read('backend/Code.gs');
const dataJs=read('public/data.js');
// 1. No hardcoded Managing Editor fallback in rules, backend, or client auth
assert(!rules.includes('isDefaultManagingEditor'));
assert(!rules.includes('ifynicoleasimole@gmail.com'));
assert(!rules.includes('egheomachristabel@gmail.com'));
assert(!gs.includes('DEFAULT_MANAGING_EDITORS'));
assert(!gs.includes('ifynicoleasimole@gmail.com'));
assert(!gs.includes('egheomachristabel@gmail.com'));
assert(!dataJs.includes('DEFAULT_MANAGING_EDITORS'));
// 2. Owner-only lock on Rebirth Worship leadership & private contact collections
for(const col of ['people_profiles','people_groups','people_private']){
 const idx=rules.indexOf(`match /${col}/`);
 assert(idx>0,`Missing match block for ${col}`);
 const block=rules.slice(idx,rules.indexOf('\n  }',idx)+4);
 assert(!block.includes('seedsAdmin()'),`${col} must not grant access to seedsAdmin()`);
 assert(block.includes('owner()'),`${col} must require owner()`);
 if(col==='people_private')assert(!block.includes('isPublic'),`${col} must not expose public reads`);
}
// 3. Dedicated SEEDS contributor collections exist and are isolated
assert(rules.includes('match /seeds_contributors/{id}'));
assert(rules.includes('match /seeds_contributors_private/{id}'));
// 4. Permanent owner immutability, owner-only reinstatement/delete, and one-time sentinel
const admBlock=rules.slice(rules.indexOf('match /seeds_admins/'),rules.indexOf('match /seeds_audit_log/'));
assert(admBlock.includes("emailKey != 'rebirth.worshippers@gmail.com'"));
assert(admBlock.includes('allow delete: if isValidEmailKey(emailKey)'));
assert(admBlock.includes('&& owner();'));
assert(admBlock.includes("existing().status == 'active' || incoming().status == existing().status"));
assert(rules.includes("item == 'editors_initialized' && owner() && incoming().revision == 1"));
// 5. All admin JS files parse cleanly & Apps Script verifies token + Firestore status strictly
new vm.Script(read('public/people.js'));
new vm.Script(read('public/publisher.js'));
new vm.Script(gs);
assert(gs.includes('if(code!==200)throw Error'));
assert(gs.includes('verifySeedsAdmin_(req.idToken)'));
// 6. Test Apps Script authorization decision paths (owner, active, suspended, revoked, missing, unauthorized)
const runVerify=(email,emailVerified,provider,fsCode,fsStatus,fsRole='managing_editor')=>{
 const sandbox={
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='FIREBASE_API_KEY'?'test-key':null,getProperties:()=>({PROJECT_ID:'demo-proj',DATABASE_ID:'demo-db',SHEET_ID:'sheet',SITE_URL:'https://example.com',CONTACT_LINE:'Regina, SK'})})},
  UrlFetchApp:{fetch:(url)=>({
   getResponseCode:()=>url.includes('identitytoolkit')?200:fsCode,
   getContentText:()=>url.includes('identitytoolkit')
    ?JSON.stringify({users:[{email,emailVerified,displayName:email,providerUserInfo:provider?[{providerId:provider}]:[]}]})
    :JSON.stringify({fields:{status:{stringValue:fsStatus},role:{stringValue:fsRole},name:{stringValue:'Editor Name'}}})
  })},
  SpreadsheetApp:{},ScriptApp:{},LockService:{},Utilities:{},MailApp:{},ContentService:{},HtmlService:{},console
 };
 const gctx=vm.createContext(sandbox);
 vm.runInContext(gs,gctx);
 return vm.runInContext("verifySeedsAdmin_('tok')",gctx);
};
assert.equal(runVerify('rebirth.worshippers@gmail.com',true,'google.com',404,'').role,'owner');
assert.equal(runVerify('active.editor@gmail.com',true,'google.com',200,'active').role,'managing_editor');
assert.throws(()=>runVerify('suspended.editor@gmail.com',true,'google.com',200,'suspended'),/no longer active/);
assert.throws(()=>runVerify('revoked.editor@gmail.com',true,'google.com',200,'revoked'),/no longer active/);
assert.throws(()=>runVerify('ifynicoleasimole@gmail.com',true,'google.com',404,''),/not authorised/);
assert.throws(()=>runVerify('egheomachristabel@gmail.com',true,'google.com',404,''),/not authorised/);
assert.throws(()=>runVerify('stranger@gmail.com',true,'google.com',404,''),/not authorised/);
assert.throws(()=>runVerify('rebirth.worshippers@gmail.com',false,'google.com',404,''),/not authorised/);
assert.throws(()=>runVerify('rebirth.worshippers@gmail.com',true,'password',404,''),/not authorised/);
console.log('Content, colour rotation, marks, downloads, owner, security rules, and Apps Script authorization checks passed.');

const peopleCtx=vm.createContext({TextEncoder,URL,matchMedia:()=>({matches:false}),setInterval(){},localStorage:{getItem:()=>2},document:{}});
for(const name of ['config','content','samples','letters','data','art','people','publisher','site','library','studio']){
 vm.runInContext(read('public/'+name+'.js'),peopleCtx);
}
const view=code=>vm.runInContext(code,peopleCtx);
view(`settings=BASE.settings;
peopleProfiles=[
 councilProfile({id:'one',name:'Council Person',active:true,isPublic:true,groups:['board'],groupRoles:{board:'Music'},bio:'Short biography'}),
 {id:'two',name:'Member Person',active:true,isPublic:true,groups:['members'],favoriteVerse:'John 12:24',funFact:'Likes puzzles'},
 {id:'three',name:'Hidden Person',active:true,isPublic:false,groups:['members']}
];
seedsContributors=[{name:'Editor Person',id:'four',active:true,isPublic:true,groups:['editorial'],funFact:'Plays chess',bio:'Private example',role:'Editor',publicEmail:'test@example.org'}]`);
assert(view('about(false)').includes('Afro-Canadian'));
assert(view('teamPage()').includes('Music'));
assert(!view('teamPage()').includes('Member Person'));
assert(view('membersPage()').includes('Council Person'));
assert(view('membersPage()').includes('John 12:24'));
assert(!view('membersPage()').includes('Hidden Person'));
view("peopleProfiles[0].groups.push('members')");
assert.equal(view('membersPage()').split('Council Person').length,2);
const editorial=view('editorialTeamPage()');
assert(editorial.includes('Plays chess')&&editorial.includes('Editor Person'));
assert(!editorial.includes('test@example.org')&&!editorial.includes('Private example'));
assert(!view('pubManagingEditorForm()').match(/name="listPublic"\s+checked/));
console.log('Council, Members and SEEDS profile tests passed.');
view("peopleProfiles.push({id:'alpha',name:'Abby',groups:['members'],active:true,isPublic:true,displayOrder:999})");
assert(view('membersPage()').indexOf('Abby')<view('membersPage()').indexOf('Council Person'));
assert(view('pages.library()').includes('<h1>Library</h1>'));

assert(view('RWLibrary.page(true)').includes('Add PDF'));
assert(view('RWLibrary.merge([])[0].pages')===15);
assert.equal(view("RWLibrary.merge([{id:'bylaws-2027',removed:true}]).length"),0);
assert.equal(view("RWLibrary.isBylawsRemoved([{id:'bylaws-2027',removed:true}])"),true);
assert.equal(view("RWLibrary.merge([{id:'staged',title:'Draft PDF',type:'Policies',description:'',cover:'data:image/jpeg;base64,AA==',pages:2,parts:1,uploading:true}]).length"),1);
assert.equal(view("RWLibrary.filter(RWLibrary.merge([]),'BYLAWS','Governance').length"),1);
assert.equal(view("RWLibrary.filter(RWLibrary.merge([]),'','Minutes').length"),0);
assert(view("RWLibrary.card(RWLibrary.merge([])[0],false)").includes('bylaws-cover.png'));
assert(view("RWLibrary.card(RWLibrary.merge([])[0],true)").includes('Replace PDF'));
assert(!view("RWLibrary.card(RWLibrary.merge([])[0],false)").includes('Replace PDF'));
assert.equal(view("RWLibrary.merge([{id:'bylaws-2027',title:'Bylaws Rev 2',type:'Governance',description:'Updated'}])[0].url"),'/documents/rebirth-worship-bylaws-2027.pdf');
assert.equal(view("RWLibrary.merge([{id:'bylaws-2027',title:'Bylaws Rev 2',type:'Governance',description:'Updated',cover:'data:image/jpeg;base64,AA==',pages:20,parts:2}])[0].url"),'');
assert.equal(view("RWLibrary.merge([{id:'bylaws-2027',title:'Bylaws Rev 2',type:'Governance',description:'Updated',cover:'data:image/jpeg;base64,AA==',pages:20,parts:2}])[0].pages"),20);
assert(view("RWLibrary.card({id:'doc1',title:'Policy',type:'Policies',description:'Desc',pages:3,parts:2,cover:'data:image/jpeg;base64,AA=='},true)").includes('Replace PDF'));
assert(!view("RWLibrary.card({id:'doc1',title:'Policy',type:'Policies',description:'Desc',pages:3,parts:2,cover:'data:image/jpeg;base64,AA=='},false)").includes('Replace PDF'));
assert.equal(view("RWLibrary.safeCover('javascript:alert(1)')"),'/documents/bylaws-cover.png');
assert.equal(view("RWLibrary.chunkCount(8*1024*1024)"),14);
assert(view("RWLibrary.categoryOptions([{type:'Custom Category'}]).includes('Custom Category')"));
assert(view("RWLibrary.categoryOptions([]).includes('Constitution and bylaws')"));
assert.match(view("RWLibrary.classifyPdfError({name:'PasswordException'})"),/password-protected/);
assert.match(view("RWLibrary.classifyPdfError({name:'InvalidPDFException'})"),/corrupted/);
assert(read('public/index.html').includes('library.js'));
assert(read('public/documents/rebirth-worship-bylaws-2027.pdf').startsWith('%PDF-'));
// Verify Library Firestore rules lock all writes & chunk updates strictly to permanent owner
const libBlock=rules.slice(rules.indexOf('match /library_documents/'),rules.indexOf('match /edition/'));
assert(!libBlock.includes('seedsAdmin()'),'library_documents must never allow seedsAdmin() writes');
assert(!libBlock.includes('isManagingEditor()'),'library_documents must never allow Managing Editor writes');
assert(libBlock.includes('allow create, update: if owner()'));
assert(libBlock.includes('allow delete: if owner() && isValidId(id);'));
assert(libBlock.includes('validCover(d.cover)'));
assert(libBlock.includes("data:image/(jpeg|png|webp);base64"));
assert(libBlock.includes("uploading != true"));
// Verify Library metadata is isolated from website edition & homepage loader
assert(!dataJs.includes('library_documents'));
// Verify About appears directly after Mission & Vision in menu
const menuLine=read('public/site.js').match(/const menu=\[.*\];/)?.[0]||'';
assert(menuLine.includes("['mission','Mission & Vision'],...links.filter(([key])=>key==='about'),['library','Library']"));
// Verify original 1224 pull-to-enter interaction remains intact
assert(read('public/site.js').includes('PULL TO ENTER')&&read('public/site.js').includes('RELEASE TO ENTER'));
console.log('Library tests and website regression checks passed.');


// Home should feature only the newest public post, even when two have the same date.
run('edition=clone(BASE);settings=edition.settings;seedsIssues=[]');
assert(!run('streamMarkup()').includes('journalRow'));
const firstPost={id:'first',title:'First',author:'A',summary:'First summary',status:'published',date:'2026-12-29',publishedAt:'2026-12-29T10:00:00Z',issueNumber:2};
const newPost={...firstPost,id:'new',title:'New',summary:'Hope & peace',contributor:{name:'Writer'},publishedAt:'2026-12-29T12:00:00Z',issueNumber:1};
ctx.testPosts=[firstPost,newPost,...['draft','scheduled','archived'].map(status=>({...newPost,id:status,status,publishedAt:'2026-12-30T12:00:00Z'}))];
const featured=run('seedsIssues=testPosts;streamMarkup()');
assert(featured.includes('href="#/seeds/new"')&&!featured.includes('href="#/seeds/first"'));
assert(featured.includes('Hope &amp; peace')&&featured.includes('By Writer')&&featured.includes('seedmark'));
assert(run('homeSeedsPost({...testPosts[1],cover:"https://example.org/cover.png"})').includes('src="https://example.org/cover.png"'));
assert.equal(run('seedsIssues=testPosts.slice(0,1);latestSeedsPost().id'),'first');
assert(!run('seedsIssues=[];edition.seeds=testPosts.slice(2);streamMarkup()').includes('journalRow'));
console.log('Homepage SEEDS preview checks passed.');

// The SEEDS introduction remains even before publication or after a withdrawal.
const welcome=run('streamMarkup()');
for(const html of [welcome,featured]){
 assert(html.includes('SEEDS is the Rebirth Worship blog.')&&html.includes('href="#/seeds"'));
}
assert(!welcome.includes('Read the post')&&featured.includes('Read the post'));

// Bylaws 3.2, including the two common spellings in the public directory.
view(`peopleProfiles=['New portfolio','Director of Programs','Director of Wellbeing','Director of Community','Finance','Director of Operations and Governance','Executive Director']
 .map((role,i)=>({name:'Director '+i,id:String(i),groups:['council'],groupRoles:{council:role},displayOrder:i+1,active:true,isPublic:true}))`);
assert.equal(view("activePublicProfilesFor('council').map(p=>p.id).join('')"),'6543210');
assert.equal(view("councilRank('Director of Well-being')"),4);
assert.equal(view("councilRank('Director of Programmes')"),5);
assert.equal(view("teamPage().match(/href=\"#\\/people\\/(\\d+)/g).map(x=>x.slice(-1)).join('')"),'6543210');
view("peopleProfiles=[];settings.council='Later|Director of Finance\\nFirst|Executive Director'");
assert(view("teamPage().indexOf('First')<teamPage().indexOf('Later')"));
console.log('Council bylaw order and SEEDS introduction checks passed.');
