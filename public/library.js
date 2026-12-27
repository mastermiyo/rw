// Public PDFs. Only the main Studio owner may write the catalog or files.
const RWLibrary=(()=>{
 const seed={id:'bylaws-2027',title:'Rebirth Worship Bylaws 2027',type:'Governance',description:'Adopted by the Council on December 26, 2026.',pages:15,cover:'/documents/bylaws-cover.png',url:'/documents/rebirth-worship-bylaws-2027.pdf'};
 const size=600*1024, max=8*1024*1024;
 let items=[seed],catalogReady=false;
 function card(d,admin){
  const id=esc(d.id),title=esc(d.title),url=d.url||'';
  const read=url?`<a class="pill" target="_blank" rel="noopener" href="${esc(url)}">Read PDF</a><a class="under" download href="${esc(url)}">Download</a>`:
   `<button class="pill" data-op="read">Read PDF</button><button class="under" data-op="download">Download</button>`;
  return `<article class="libDoc" data-key="${id}">
    <button type="button" class="libCover" data-op="preview" aria-label="Preview first page of ${title}"><img loading="lazy" src="${esc(d.cover)}" alt="First page of ${title}"></button>
    <div><span class="mono">${esc(d.type)} · PDF · ${d.pages} ${d.pages===1?'page':'pages'}</span>
    <h2>${title}</h2><p>${esc(d.description)}</p>
    <div class="actions">${read}<button class="under" data-op="preview">First page</button></div>
    ${admin?'<div class="actions"><button class="under" data-op="edit">Edit details</button><button class="under" data-op="remove">Remove</button></div>':''}</div></article>`;
 }
 function page(admin=false){
  return `<section id="libRoot" class="library ${admin?'':'pad Milk'}">
   ${admin?'<h3>Library</h3><p>Library changes go live immediately and are separate from site drafts. Upload public PDFs only.</p><button class="pill" data-op="add" disabled>Add PDF</button><div id="libEdit"></div>':'<div class="mono">Rebirth Worship / Regina</div><h1>Library</h1>'}
   <div class="libTools"><label>Search the library<input type="search" placeholder="Search by title or keyword"></label><label>Document type<select><option value="">All types</option></select></label></div>
   <div role="status" class="libStatus"></div><div class="libList">${items.map(d=>card(d,admin)).join('')}</div></section>`;
 }
 function merge(rows){
  return [...(rows.some(d=>d.id===seed.id)?[]:[seed]),...rows.filter(d=>!d.removed).map(d=>d.id===seed.id?{...d,cover:seed.cover,url:seed.url,pages:seed.pages}:{...d,url:''})].sort((a,b)=>a.title.localeCompare(b.title,'en-CA'));
 }
 function filter(rows,q,type){
  return rows.filter(d=>(!type||type===d.type)&&[d.title,d.type,d.description].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 }
 async function prepare(file){
  if(!file||file.size>max||!file.size)throw Error('Choose a PDF up to 8 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('Choose a valid PDF.');
  const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/build/';
  const pdf=await import(base+'pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';
  const task=pdf.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false});
  try{
   const doc=await task.promise,page=await doc.getPage(1);
   const v=page.getViewport({scale:1}),viewport=page.getViewport({scale:960/Math.max(v.width,v.height)});
   const canvas=document.createElement('canvas');
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
   let cover=canvas.toDataURL('image/jpeg',.82);
   if(cover.length>600000)cover=canvas.toDataURL('image/jpeg',.48);
   if(cover.length>600000)throw Error('The cover is too large. Try an optimized PDF.');
   return {bytes,cover,pages:doc.numPages};
  }finally{await task.destroy()}
 }
 function mount(){
  const root=document.querySelector('#libRoot');
  if(!root)return;
  const admin=!!root.querySelector('#libEdit')&&DB.allowed();
  const {F,db}=DB.ctx(),key='library_documents';
  const el=x=>root.querySelector(x),q=el('input[type=search]'),types=el('.libTools select'),list=el('.libList'),status=el('.libStatus');
  const ref=id=>F.doc(db,key,id);
  const message=t=>status.textContent=t;
  const draw=()=>{
   const rows=filter(items,q.value,types.value);
   list.innerHTML=rows.map(d=>card(d,admin)).join('')||(items.length?'<p>No matching documents. Try a different title or type.</p>':'<p>No documents have been published yet.</p>');
  };
  const update=()=>{
   const prev=types.value;
   types.innerHTML='<option value="">All types</option>'+[...new Set(items.map(d=>d.type))].sort().map(t=>`<option>${esc(t)}</option>`).join('');
   types.value=prev;if(types.selectedIndex<0)types.value='';
   draw();
  };
  q.oninput=types.onchange=draw;
  update();
  async function refresh(){
   if(!F||!db)return;
   try{
    const snap=await F.getDocsFromServer(F.collection(db,key));
    if(!root.isConnected)return;
    items=merge(snap.docs.map(d=>({...d.data(),id:d.id})));
    catalogReady=true;
    if(admin)el('[data-op="add"]').disabled=false;
    update();
   }catch(e){
    if(admin)message('Library access unavailable. Publish the latest Firestore rules and reload.');
    else if(e.code!=='permission-denied')message('The full library could not load. Refresh to try again.');
   }
  }
  refresh();
  function editor(d){
   const box=el('#libEdit');
   box.innerHTML=`<form class="pubCard"><h3>${d?'Edit document':'New document'}</h3>
   ${d?'':'<label>PDF file · up to 8 MB<input type="file" name="pdf" required accept=".pdf,application/pdf"></label><div class="libProof"></div>'}
   <label>Document title<input required name="title" maxlength="140" value="${esc(d?.title||'')}"></label>
   <label>Type<input required name="type" maxlength="60" placeholder="e.g. Governance" list="libTypes" value="${esc(d?.type||'')}"></label>
   <datalist id="libTypes">${[...new Set(items.map(x=>x.type))].map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>
   <label>Description (optional)<textarea name="description" maxlength="500">${esc(d?.description||'')}</textarea></label>
   <p role="status"></p><div class="actions"><button class="pill" ${d?'':'disabled'}>${d?'Save changes':'Publish PDF'}</button><button type="button" class="under">Cancel</button></div></form>`;
   const form=box.querySelector('form'),submit=form.querySelector('.pill'),feedback=form.querySelector('[role=status]');
   form.querySelector('.under').onclick=()=>box.replaceChildren();
   form.scrollIntoView({block:'nearest'});
   let upload=null,seq=0;
   if(!d)form.elements.pdf.onchange=async e=>{
    const file=e.target.files[0],ticket=++seq;
    submit.disabled=true;upload=null;el('.libProof').replaceChildren();if(!file)return;
    if(!form.elements.title.value)form.elements.title.value=file.name.replace(/\.pdf$/i,'').replace(/[-_]/g,' ').slice(0,140);
    feedback.textContent='Preparing first page…';
    try{
     const result=await prepare(file);if(ticket!==seq||!form.isConnected)return;
     upload=result;el('.libProof').innerHTML=`<img alt="First page preview" src="${result.cover}">`;
     feedback.textContent=result.pages+' pages · Check the cover before publishing.';submit.disabled=false;
    }catch(err){if(ticket===seq)feedback.textContent='Unable to preview. Use an unlocked PDF up to 8 MB and check your connection.'}
   };
   form.onsubmit=async e=>{
    e.preventDefault();if(!DB.allowed()||submit.disabled||(!d&&!upload))return;
    const fd=new FormData(form),meta=Object.fromEntries(['title','type','description'].map(k=>[k,fd.get(k).trim()]));
    if(!meta.title||!meta.type){feedback.textContent='Enter a title and type.';return}
    form.inert=true;feedback.textContent='Saving…';
    try{
     if(d){
      if(d.id===seed.id)await F.setDoc(ref(d.id),meta);
      else await F.updateDoc(ref(d.id),meta);
     }else{
      const {bytes,cover,pages}=upload,r=F.doc(F.collection(db,key)),batch=F.writeBatch(db);
      batch.set(r,{...meta,cover,pages,parts:Math.ceil(bytes.length/size)});
      for(let i=0;i<bytes.length;i+=size)batch.set(F.doc(r,'parts',String(i/size)),{data:F.Bytes.fromUint8Array(bytes.slice(i,i+size))});
      await batch.commit();
     }
     box.replaceChildren();q.value=types.value='';message('Saved to the public Library.');await refresh();
    }catch{feedback.textContent='Could not save. Check your access and connection.';form.inert=false}
   };
  }
  root.onclick=async e=>{
   const btn=e.target.closest('[data-op]');if(!btn)return;
   const op=btn.dataset.op,d=items.find(x=>x.id===btn.closest('[data-key]')?.dataset.key);
   if(op==='preview'&&d){pop(`<img class="libZoom" alt="First page of ${esc(d.title)}" src="${esc(d.cover)}">`);return}
   btn.disabled=true;message('');
   try{
    if(op==='read'||op==='download'){
     const chunks=await Promise.all(Array.from({length:d.parts},(_,i)=>F.getDoc(F.doc(ref(d.id),'parts',String(i))).then(s=>s.data().data.toUint8Array())));
     const url=URL.createObjectURL(new Blob(chunks,{type:'application/pdf'}));
     if(op==='read')pop(`<iframe class="libReader" src="${url}" title="${esc(d.title)}"></iframe><a class="under" href="${url}" target="_blank" rel="noopener">Open PDF in new tab</a>`);
     else{const a=document.createElement('a');a.download=(slug(d.title)||'document')+'.pdf';a.href=url;a.click()}
     if(op==='read')document.querySelector('#pop').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
     else setTimeout(()=>URL.revokeObjectURL(url),60000);
    }else if(admin&&catalogReady&&DB.allowed()){
     if(op==='add'||op==='edit')editor(d);
     if(op==='remove'&&confirm(d.id===seed.id?'Remove the bylaws listing? The original PDF will remain available at its direct URL.':'Permanently remove “'+d.title+'” and its PDF from the public Library?')){
      if(d.id===seed.id)await F.setDoc(ref(d.id),{removed:true});
      else{
       const batch=F.writeBatch(db);
       for(let i=0;i<d.parts;i++)batch.delete(F.doc(ref(d.id),'parts',String(i)));
       batch.delete(ref(d.id));await batch.commit();
      }
      el('#libEdit').replaceChildren();await refresh();
     }
    }
   }catch{message('Unable to complete that action. Refresh and try again.')}
   finally{btn.disabled=false}
  };
 }
 return {page,mount,filter,merge,card};
})();
