// Public PDFs. Only the main Studio owner may write the catalog or files.
const RWLibrary=(()=>{
 const seed={id:'bylaws-2027',title:'Rebirth Worship Bylaws 2027',type:'Governance',description:'Adopted by the Council on December 26, 2026.',pages:15,cover:'/documents/bylaws-cover.png',url:'/documents/rebirth-worship-bylaws-2027.pdf'};
 const suggestedCategories=['Constitution and bylaws','Policies','Annual reports','Public statements','Governance documents','Guidelines','Other approved publications'];
 const size=600*1024, max=8*1024*1024, batchChunks=3;
 const pdfBase='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/build/';
 let items=[seed],bylawsRemoved=false,catalogReady=false,pdfLibPromise=null;
 let viewerState={task:null,doc:null,page:1,zoom:1,fitMode:true,full:false,url:'',ownedUrl:false,cleanup:null,renderSeq:0};

 function safeCover(src){
  const s=String(src||'').trim();
  if(/^\/documents\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp)$/i.test(s))return s;
  if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s))return s;
  return seed.cover;
 }
 function loadPdfJs(){
  if(!pdfLibPromise){
   pdfLibPromise=import(pdfBase+'pdf.min.mjs').then(pdf=>{
    pdf.GlobalWorkerOptions.workerSrc=pdfBase+'pdf.worker.min.mjs';
    return pdf;
   }).catch(err=>{
    pdfLibPromise=null;
    throw err;
   });
  }
  return pdfLibPromise;
 }
 function chunkCount(byteLength){
  const n=Number(byteLength||0);
  if(n<=0)return 0;
  return Math.ceil(n/size);
 }
 function card(d,admin){
  const id=esc(d.id),title=esc(d.title),url=d.url||'';
  const coverSrc=esc(safeCover(d.cover));
  const dlName=esc((slug(d.title)||'document')+'.pdf');
  const dl=url?`<a class="under" download="${dlName}" href="${esc(url)}">Download</a>`:`<button type="button" class="under" data-op="download">Download</button>`;
  const pagesText=`${d.pages} ${d.pages===1?'page':'pages'}`;
  return `<article class="libDoc" data-key="${id}">
    <button type="button" class="libCover" data-op="preview" aria-label="Preview first page of ${title}"><img loading="lazy" src="${coverSrc}" alt="First page of ${title}"></button>
    <div class="libMeta">
     <div class="mono libKicker">${esc(d.type)} · PDF · ${pagesText}</div>
     <h2>${title}</h2>
     ${d.description?`<p>${esc(d.description)}</p>`:''}
     <div class="actions"><button type="button" class="pill" data-op="read">Read PDF</button>${dl}<button type="button" class="under" data-op="preview">First page</button></div>
     ${admin?`<div class="actions libAdminActions"><button type="button" class="under" data-op="edit">Edit details</button><button type="button" class="under" data-op="replace">Replace PDF</button><button type="button" class="under" data-op="remove">Remove</button></div>`:''}
    </div></article>`;
 }
 function page(admin=false){
  return `<section id="libRoot" class="library ${admin?'libStudio':'pad Milk'}">
   ${admin?`<div class="libHead"><h3>Library</h3><p>Library changes publish immediately and stay separate from website drafts. Upload public PDFs up to 8 MB.</p><button type="button" class="pill" data-op="add" disabled>Add PDF</button></div><div id="libRestore"></div><div id="libEdit"></div>`:`<div class="mono">Rebirth Worship / Regina</div><h1>Library</h1><p class="lead libIntro">Official documents, bylaws, policies and approved publications from Rebirth Worship.</p>`}
   <div class="libTools"><label>Search the library<input type="search" placeholder="Search by title, category or keyword"></label><label>Category<select><option value="">All categories</option></select></label></div>
   <div class="libBar"><div role="status" class="libStatus"></div><div class="mono libCount"></div></div>
   <div class="libList"></div></section>`;
 }
 function isBylawsRemoved(rows){
  return Array.isArray(rows)&&rows.some(d=>d&&d.id===seed.id&&d.removed===true);
 }
 function merge(rows){
  const list=Array.isArray(rows)?rows:[];
  const hasSeed=list.some(d=>d&&d.id===seed.id);
  const uploaded=list.filter(d=>d&&!d.removed&&d.uploading!==true).map(d=>{
   if(d.id===seed.id){
    const hasUploadedPdf=Number(d.parts||0)>0&&typeof d.cover==='string'&&d.cover.length>0;
    return hasUploadedPdf
     ?{...d,id:seed.id,url:'',cover:safeCover(d.cover)}
     :{...d,id:seed.id,cover:seed.cover,url:seed.url,pages:seed.pages};
   }
   return {...d,url:'',cover:safeCover(d.cover)};
  });
  return [...(hasSeed?[]:[seed]),...uploaded].sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'en-CA'));
 }
 function filter(rows,q,type){
  const needle=String(q||'').trim().toLowerCase();
  return rows.filter(d=>(!type||type===d.type)&&(!needle||[d.title,d.type,d.description].join(' ').toLowerCase().includes(needle)));
 }
 function categoryOptions(rows){
  const set=new Set(suggestedCategories);
  for(const d of (rows||[]))if(d?.type)set.add(d.type);
  return [...set].sort((a,b)=>a.localeCompare(b,'en-CA'));
 }
 function classifyPdfError(err){
  const name=String(err?.name||'');
  const msg=String(err?.message||'');
  if(name==='PasswordException'||/password/i.test(msg))return 'This PDF is password-protected. Remove password protection and try again.';
  if(name==='InvalidPDFException'||/invalid pdf|missing pdf|format error/i.test(msg))return 'This file appears to be corrupted or is not a readable PDF.';
  if(/8 MB|valid PDF|cover is too large|empty/i.test(msg))return msg;
  return 'Unable to read this PDF. Use an unlocked PDF up to 8 MB and check your connection.';
 }
 async function prepare(file){
  if(!file||!file.size)throw Error('Choose a non-empty PDF file.');
  if(file.size>max)throw Error('Choose a PDF up to 8 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.length<5||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('Choose a valid PDF file.');
  let pdf;
  try{
   pdf=await loadPdfJs();
  }catch{
   throw Error('The PDF preview tool could not load. Check your internet connection and try again.');
  }
  const task=pdf.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false});
  try{
   const doc=await task.promise;
   if(!doc.numPages||doc.numPages>2000)throw Error('PDF must contain between 1 and 2,000 pages.');
   const pg=await doc.getPage(1);
   const v=pg.getViewport({scale:1});
   const scale=960/Math.max(v.width,v.height);
   const viewport=pg.getViewport({scale});
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.ceil(viewport.width));
   canvas.height=Math.max(1,Math.ceil(viewport.height));
   await pg.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
   let cover=canvas.toDataURL('image/jpeg',.82);
   if(cover.length>600000)cover=canvas.toDataURL('image/jpeg',.62);
   if(cover.length>600000)cover=canvas.toDataURL('image/jpeg',.44);
   if(cover.length>600000)throw Error('The first-page preview image is too large. Try an optimized PDF.');
   return {bytes,cover,pages:doc.numPages};
  }catch(err){
   throw Error(classifyPdfError(err));
  }finally{
   await task.destroy().catch(()=>{});
  }
 }
 async function fetchPdfBytes(d,F,ref){
  if(d.url){
   const r=await fetch(d.url);
   if(!r.ok)throw Error('The PDF file could not be downloaded.');
   return new Uint8Array(await r.arrayBuffer());
  }
  const count=Number(d.parts||0);
  if(count<=0||count>14)throw Error('This document is missing its stored file metadata.');
  const parts=await Promise.all(Array.from({length:count},async(_,i)=>{
   const snap=await F.getDocFromServer(F.doc(ref(d.id),'parts',String(i)));
   if(!snap.exists()||!snap.data()?.data)throw Error('A part of this PDF could not be retrieved.');
   return snap.data().data.toUint8Array();
  }));
  const total=parts.reduce((sum,p)=>sum+p.length,0);
  const out=new Uint8Array(total);
  let offset=0;
  for(const p of parts){out.set(p,offset);offset+=p.length}
  if(out.length<5||String.fromCharCode(...out.slice(0,5))!=='%PDF-')throw Error('The stored PDF appears incomplete or unreadable.');
  return out;
 }
 function destroyViewer(){
  const st=viewerState;
  viewerState={task:null,doc:null,page:1,zoom:1,fitMode:true,full:false,url:'',ownedUrl:false,cleanup:null,renderSeq:st.renderSeq+1};
  if(st.cleanup)st.cleanup();
  if(st.task)st.task.destroy().catch(()=>{});
  if(st.ownedUrl&&st.url)URL.revokeObjectURL(st.url);
  if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});
 }
 function openFallbackViewer(d,url,ownedUrl,note){
  const dialog=document.querySelector('#pop');
  if(!dialog)return;
  destroyViewer();
  const dlName=esc((slug(d.title)||'document')+'.pdf');
  viewerState.url=url;
  viewerState.ownedUrl=ownedUrl;
  dialog.classList.add('libDialog','libViewerDialog');
  pop(`<div class="libViewer">
   <div class="libViewerBar">
    <div class="libViewerTitle"><button type="button" class="under" data-vop="close">← Library</button><div><strong>${esc(d.title)}</strong><span class="mono">${esc(d.type)} · ${d.pages} ${d.pages===1?'page':'pages'}</span></div></div>
    <div class="libViewerControls"><a class="pill outline" href="${esc(url)}" target="_blank" rel="noopener">Open PDF</a><a class="pill" download="${dlName}" href="${esc(url)}">Download</a></div>
   </div>
   ${note?`<p class="mono libViewerNote">${esc(note)}</p>`:''}
   <iframe class="libReader" src="${esc(url)}" title="${esc(d.title)}"></iframe>
  </div>`);
  const closeBtn=dialog.querySelector('[data-vop="close"]');
  if(closeBtn)closeBtn.onclick=()=>dialog.close();
  const onClose=()=>{dialog.classList.remove('libDialog','libViewerDialog','libFullscreen');destroyViewer()};
  viewerState.cleanup=()=>dialog.removeEventListener('close',onClose);
  dialog.addEventListener('close',onClose,{once:true});
 }
 async function openReader(d,bytes,url,ownedUrl){
  const dialog=document.querySelector('#pop');
  if(!dialog)return;
  let pdf;
  try{
   pdf=await loadPdfJs();
  }catch{
   openFallbackViewer(d,url,ownedUrl,'Interactive viewer unavailable offline; showing browser PDF view.');
   return;
  }
  destroyViewer();
  const dlName=esc((slug(d.title)||'document')+'.pdf');
  dialog.classList.add('libDialog','libViewerDialog');
  pop(`<div class="libViewer">
   <div class="libViewerBar">
    <div class="libViewerTitle">
     <button type="button" class="under" data-vop="close">← Library</button>
     <div class="libViewerHeading"><strong>${esc(d.title)}</strong><span class="mono">${esc(d.type)} · <span data-v="total">${d.pages}</span> ${d.pages===1?'page':'pages'}</span></div>
    </div>
    <div class="libViewerControls" role="toolbar" aria-label="Document controls">
     <div class="libPageNav">
      <button type="button" class="libToolBtn" data-vop="prev" aria-label="Previous page">‹</button>
      <label class="libPageJump"><span class="srOnly">Page number</span><input type="number" min="1" max="${d.pages}" value="1" data-v="pageInput" inputmode="numeric"></label>
      <span class="mono libPageTotal">/ <span data-v="maxPage">${d.pages}</span></span>
      <button type="button" class="libToolBtn" data-vop="next" aria-label="Next page">›</button>
     </div>
     <div class="libZoomNav">
      <button type="button" class="libToolBtn" data-vop="zoomOut" aria-label="Zoom out">−</button>
      <button type="button" class="libToolBtn libFitBtn" data-vop="zoomFit" aria-label="Fit to width">Fit</button>
      <span class="mono libZoomPct" data-v="zoomPct">100%</span>
      <button type="button" class="libToolBtn" data-vop="zoomIn" aria-label="Zoom in">+</button>
     </div>
     <button type="button" class="under libFullBtn" data-vop="full">Full screen</button>
     <a class="under" href="${esc(url)}" target="_blank" rel="noopener">Open tab</a>
     <a class="pill" download="${dlName}" href="${esc(url)}">Download</a>
    </div>
   </div>
   <div class="libStage" tabindex="0">
    <p class="mono libStageStatus" role="status" data-v="status">Loading document…</p>
    <div class="libCanvasWrap"><canvas></canvas></div>
   </div>
  </div>`);
  const viewer=dialog.querySelector('.libViewer');
  const stage=dialog.querySelector('.libStage');
  const canvas=dialog.querySelector('canvas');
  const statusEl=dialog.querySelector('[data-v="status"]');
  const pageInput=dialog.querySelector('[data-v="pageInput"]');
  const maxPageEl=dialog.querySelector('[data-v="maxPage"]');
  const totalEl=dialog.querySelector('[data-v="total"]');
  const zoomPctEl=dialog.querySelector('[data-v="zoomPct"]');
  const prevBtn=dialog.querySelector('[data-vop="prev"]');
  const nextBtn=dialog.querySelector('[data-vop="next"]');
  const fullBtn=dialog.querySelector('[data-vop="full"]');
  const st=viewerState;
  st.url=url;
  st.ownedUrl=ownedUrl;

  const updateControls=()=>{
   const num=st.doc?.numPages||d.pages||1;
   pageInput.max=String(num);
   pageInput.value=String(st.page);
   maxPageEl.textContent=String(num);
   totalEl.textContent=String(num);
   prevBtn.disabled=st.page<=1;
   nextBtn.disabled=st.page>=num;
   zoomPctEl.textContent=Math.round(st.zoom*100)+'%';
   fullBtn.textContent=st.full?'Exit full':'Full screen';
  };
  const renderPage=async()=>{
   if(!st.doc||!dialog.open)return;
   const ticket=++st.renderSeq;
   statusEl.textContent=`Rendering page ${st.page} of ${st.doc.numPages}…`;
   statusEl.hidden=false;
   try{
    const pg=await st.doc.getPage(st.page);
    if(ticket!==st.renderSeq||!dialog.open)return;
    const baseVp=pg.getViewport({scale:1});
    if(st.fitMode){
     const avail=Math.max(240,(stage.clientWidth||window.innerWidth)-32);
     st.zoom=Math.min(2.4,Math.max(0.45,avail/baseVp.width));
    }
    const cssVp=pg.getViewport({scale:st.zoom});
    const dpr=Math.min(window.devicePixelRatio||1,2.25);
    const drawVp=pg.getViewport({scale:st.zoom*dpr});
    canvas.width=Math.max(1,Math.floor(drawVp.width));
    canvas.height=Math.max(1,Math.floor(drawVp.height));
    canvas.style.width=Math.floor(cssVp.width)+'px';
    canvas.style.height=Math.floor(cssVp.height)+'px';
    await pg.render({canvasContext:canvas.getContext('2d'),viewport:drawVp}).promise;
    if(ticket!==st.renderSeq)return;
    statusEl.hidden=true;
    updateControls();
   }catch{
    if(ticket===st.renderSeq){
     statusEl.textContent='Could not render this page. Try downloading or opening in a new tab.';
     statusEl.hidden=false;
    }
   }
  };
  const setPage=n=>{
   const num=st.doc?.numPages||d.pages||1;
   const target=Math.min(num,Math.max(1,Math.round(Number(n)||1)));
   if(target===st.page)return updateControls();
   st.page=target;
   stage.scrollTop=0;
   renderPage();
  };
  const setZoom=(next,fit=false)=>{
   st.fitMode=fit;
   st.zoom=Math.min(3.0,Math.max(0.4,next));
   renderPage();
  };
  const toggleFull=async()=>{
   if(!st.full){
    st.full=true;
    dialog.classList.add('libFullscreen');
    if(viewer.requestFullscreen){
     try{await viewer.requestFullscreen()}catch{}
    }
   }else{
    st.full=false;
    dialog.classList.remove('libFullscreen');
    if(document.fullscreenElement&&document.exitFullscreen){
     try{await document.exitFullscreen()}catch{}
    }
   }
   updateControls();
   if(st.fitMode)setTimeout(renderPage,80);
  };
  const onFsChange=()=>{
   if(!document.fullscreenElement&&st.full){
    st.full=false;
    dialog.classList.remove('libFullscreen');
    updateControls();
    if(st.fitMode)setTimeout(renderPage,80);
   }
  };
  const onResize=()=>{if(st.fitMode&&dialog.open)renderPage()};
  const onKey=e=>{
   if(!dialog.open||e.target===pageInput)return;
   if(e.key==='ArrowLeft'){e.preventDefault();setPage(st.page-1)}
   else if(e.key==='ArrowRight'){e.preventDefault();setPage(st.page+1)}
   else if(e.key==='+'||e.key==='='){e.preventDefault();setZoom(st.zoom+0.2,false)}
   else if(e.key==='-'){e.preventDefault();setZoom(st.zoom-0.2,false)}
  };
  dialog.querySelector('[data-vop="close"]').onclick=()=>dialog.close();
  prevBtn.onclick=()=>setPage(st.page-1);
  nextBtn.onclick=()=>setPage(st.page+1);
  pageInput.onchange=()=>setPage(pageInput.value);
  dialog.querySelector('[data-vop="zoomIn"]').onclick=()=>setZoom(st.zoom+0.25,false);
  dialog.querySelector('[data-vop="zoomOut"]').onclick=()=>setZoom(st.zoom-0.25,false);
  dialog.querySelector('[data-vop="zoomFit"]').onclick=()=>setZoom(1,true);
  fullBtn.onclick=toggleFull;

  const onClose=()=>{
   dialog.classList.remove('libDialog','libViewerDialog','libFullscreen');
   destroyViewer();
  };
  document.addEventListener('fullscreenchange',onFsChange);
  window.addEventListener('resize',onResize);
  dialog.addEventListener('keydown',onKey);
  dialog.addEventListener('close',onClose,{once:true});
  st.cleanup=()=>{
   document.removeEventListener('fullscreenchange',onFsChange);
   window.removeEventListener('resize',onResize);
   dialog.removeEventListener('keydown',onKey);
   dialog.removeEventListener('close',onClose);
  };
  try{
   const task=pdf.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false});
   st.task=task;
   st.doc=await task.promise;
   if(!dialog.open)return;
   await renderPage();
  }catch{
   openFallbackViewer(d,url,ownedUrl,'Showing browser PDF view.');
  }
 }
 function openCoverPreview(d){
  const dialog=document.querySelector('#pop');
  if(!dialog)return;
  dialog.classList.add('libDialog');
  const dlName=esc((slug(d.title)||'document')+'.pdf');
  const dl=d.url?`<a class="under" download="${dlName}" href="${esc(d.url)}">Download</a>`:'';
  pop(`<div class="libCoverModal">
   <div class="libViewerBar">
    <div class="libViewerTitle"><button type="button" class="under" data-vop="close">← Library</button><div class="libViewerHeading"><strong>${esc(d.title)}</strong><span class="mono">${esc(d.type)} · ${d.pages} ${d.pages===1?'page':'pages'}</span></div></div>
    <div class="libViewerControls">${dl}</div>
   </div>
   <img class="libZoom" alt="First page of ${esc(d.title)}" src="${esc(safeCover(d.cover))}">
  </div>`);
  dialog.querySelector('[data-vop="close"]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>dialog.classList.remove('libDialog'),{once:true});
 }
 async function writeChunksInBatches(F,db,docRef,bytes,onProgress){
  const total=chunkCount(bytes.length);
  const written=[];
  for(let start=0;start<total;start+=batchChunks){
   const batch=F.writeBatch(db);
   const end=Math.min(total,start+batchChunks);
   for(let i=start;i<end;i++){
    const slice=bytes.slice(i*size,Math.min(bytes.length,(i+1)*size));
    batch.set(F.doc(docRef,'parts',String(i)),{data:F.Bytes.fromUint8Array(slice)});
   }
   await batch.commit();
   for(let i=start;i<end;i++)written.push(i);
   if(onProgress)onProgress(end,total);
  }
  return {total,written};
 }
 async function cleanupDocAndParts(F,db,docRef,partIndexes,deleteDoc){
  try{
   for(let start=0;start<partIndexes.length;start+=batchChunks){
    const batch=F.writeBatch(db);
    for(const idx of partIndexes.slice(start,start+batchChunks))batch.delete(F.doc(docRef,'parts',String(idx)));
    await batch.commit();
   }
   if(deleteDoc)await F.deleteDoc(docRef);
  }catch{}
 }
 function mount(){
  const root=document.querySelector('#libRoot');
  if(!root)return;
  const admin=!!root.querySelector('#libEdit')&&DB.allowed();
  const {F,db}=DB.ctx(),key='library_documents';
  const el=x=>root.querySelector(x),q=el('input[type=search]'),types=el('.libTools select'),list=el('.libList'),status=el('.libStatus'),countEl=el('.libCount');
  const restoreBox=el('#libRestore');
  const ref=id=>F.doc(db,key,id);
  const message=t=>{if(status)status.textContent=t};
  const draw=()=>{
   const rows=filter(items,q.value,types.value);
   if(countEl)countEl.textContent=rows.length===items.length?`${items.length} ${items.length===1?'document':'documents'}`:`${rows.length} of ${items.length}`;
   list.innerHTML=rows.map(d=>card(d,admin)).join('')||(items.length?'<p class="libEmpty">No matching documents. Try a different title or category.</p>':'<p class="libEmpty">No documents are currently published in the Library.</p>');
  };
  const drawRestore=()=>{
   if(!restoreBox)return;
   restoreBox.innerHTML=admin&&bylawsRemoved?`<div class="libRestoreBanner"><div><strong>Rebirth Worship Bylaws 2027</strong><p>This bundled document is currently hidden from the public Library. Its original PDF file remains preserved.</p></div><button type="button" class="pill outline" data-op="restore">Restore listing</button></div>`:'';
  };
  const update=()=>{
   const prev=types.value;
   types.innerHTML='<option value="">All categories</option>'+[...new Set(items.map(d=>d.type))].sort((a,b)=>a.localeCompare(b,'en-CA')).map(t=>`<option>${esc(t)}</option>`).join('');
   types.value=prev;if(types.selectedIndex<0)types.value='';
   drawRestore();
   draw();
  };
  q.oninput=types.onchange=draw;
  update();
  async function refresh(){
   if(!F||!db)return;
   try{
    const snap=await F.getDocsFromServer(F.collection(db,key));
    if(!root.isConnected)return;
    const raw=snap.docs.map(d=>({...d.data(),id:d.id}));
    bylawsRemoved=isBylawsRemoved(raw);
    items=merge(raw);
    catalogReady=true;
    if(admin)el('[data-op="add"]').disabled=false;
    update();
   }catch(e){
    if(admin)message('Library access unavailable. Ensure the latest Firestore rules are deployed and reload.');
    else if(e.code!=='permission-denied')message('The full library could not load. Refresh to try again.');
   }
  }
  if(admin&&!catalogReady)message('Loading Library catalog…');
  refresh().then(()=>{if(admin&&catalogReady&&status.textContent==='Loading Library catalog…')message('')});
  function editor(d,mode='edit'){
   const isNew=!d;
   const isReplace=!isNew&&mode==='replace';
   const isSeed=!isNew&&d.id===seed.id;
   const box=el('#libEdit');
   const cats=categoryOptions(items);
   box.innerHTML=`<form class="pubCard libForm">
    <div class="toolbar"><h3>${isNew?'New document':isReplace?'Replace PDF':'Edit document'}</h3><button type="button" class="under" data-cancel>Cancel</button></div>
    ${isNew||isReplace?`<label>${isReplace?'Replacement PDF file':'PDF file'} · up to 8 MB<input type="file" name="pdf" ${isNew||isReplace?'required':''} accept=".pdf,application/pdf"></label><div class="libProof">${isReplace&&d.cover?`<img alt="Current first page of ${esc(d.title)}" src="${esc(safeCover(d.cover))}">`:''}</div>`:`<label>Replace PDF file (optional, up to 8 MB)<input type="file" name="pdf" accept=".pdf,application/pdf"></label><div class="libProof">${d.cover?`<img alt="Current first page of ${esc(d.title)}" src="${esc(safeCover(d.cover))}">`:''}</div>`}
    <label>Document title<input required name="title" maxlength="140" value="${esc(d?.title||'')}"></label>
    <label>Category<input required name="type" maxlength="60" placeholder="e.g. Constitution and bylaws" list="libTypes" value="${esc(d?.type||'')}"></label>
    <datalist id="libTypes">${cats.map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>
    <label>Short description (optional)<textarea name="description" maxlength="500" placeholder="Brief summary shown in the Library archive">${esc(d?.description||'')}</textarea></label>
    <p role="status" class="libFormStatus"></p>
    <div class="actions"><button type="submit" class="pill" ${isNew||isReplace?'disabled':''}>${isNew?'Publish PDF':isReplace?'Replace & publish':'Save changes'}</button><button type="button" class="under" data-cancel>Cancel</button></div>
   </form>`;
   const form=box.querySelector('form'),submit=form.querySelector('button[type=submit]'),feedback=form.querySelector('.libFormStatus'),proof=form.querySelector('.libProof');
   form.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>box.replaceChildren());
   form.scrollIntoView({block:'nearest'});
   let upload=null,seq=0;
   const fileInput=form.elements.pdf;
   if(fileInput)fileInput.onchange=async e=>{
    const file=e.target.files[0],ticket=++seq;
    upload=null;
    if(isNew||isReplace)submit.disabled=true;
    if(!file){
     if(d?.cover&&!isNew)proof.innerHTML=`<img alt="Current first page of ${esc(d.title)}" src="${esc(safeCover(d.cover))}">`;
     else proof.replaceChildren();
     feedback.textContent='';
     return;
    }
    if(isNew&&!form.elements.title.value.trim()){
     form.elements.title.value=file.name.replace(/\.pdf$/i,'').replace(/[-_]+/g,' ').trim().slice(0,140);
    }
    feedback.textContent='Preparing first-page preview…';
    try{
     const result=await prepare(file);
     if(ticket!==seq||!form.isConnected)return;
     upload=result;
     proof.innerHTML=`<img alt="First page preview" src="${esc(result.cover)}">`;
     feedback.textContent=`${result.pages} ${result.pages===1?'page':'pages'} ready · Check the preview before publishing.`;
     submit.disabled=false;
    }catch(err){
     if(ticket===seq){
      upload=null;
      proof.replaceChildren();
      feedback.textContent=classifyPdfError(err);
      submit.disabled=isNew||isReplace;
     }
    }
   };
   form.onsubmit=async e=>{
    e.preventDefault();
    if(!DB.allowed()||submit.disabled||(isNew&&!upload)||(isReplace&&!upload))return;
    const fd=new FormData(form);
    const meta={title:String(fd.get('title')||'').trim(),type:String(fd.get('type')||'').trim(),description:String(fd.get('description')||'').trim()};
    if(!meta.title||!meta.type){feedback.textContent='Enter both a document title and category.';return}
    form.inert=true;
    feedback.textContent=upload?'Uploading PDF…':'Saving changes…';
    let createdRef=null,written=[];
    try{
     if(isNew){
      const {bytes,cover,pages}=upload;
      const total=chunkCount(bytes.length);
      createdRef=F.doc(F.collection(db,key));
      await F.setDoc(createdRef,{...meta,cover,pages,parts:total,uploading:true});
      const res=await writeChunksInBatches(F,db,createdRef,bytes,(done,all)=>{
       feedback.textContent=`Uploading PDF (${done} of ${all} parts)…`;
      });
      written=res.written;
      await F.updateDoc(createdRef,{...meta,cover,pages,parts:total,uploading:false});
      message(`Published “${meta.title}” to the public Library.`);
     }else if(upload){
      const {bytes,cover,pages}=upload;
      const oldParts=Number(d.parts||0);
      const total=chunkCount(bytes.length);
      const target=ref(d.id);
      if(isSeed&&oldParts===0){
       createdRef=target;
       await F.setDoc(target,{...meta,cover,pages,parts:total,uploading:true});
      }else{
       await F.updateDoc(target,{uploading:true});
      }
      const res=await writeChunksInBatches(F,db,target,bytes,(done,all)=>{
       feedback.textContent=`Uploading revised PDF (${done} of ${all} parts)…`;
      });
      if(createdRef)written=res.written;
      await F.updateDoc(target,{...meta,cover,pages,parts:total,uploading:false});
      createdRef=null;
      if(oldParts>total){
       const extras=Array.from({length:oldParts-total},(_,i)=>total+i);
       await cleanupDocAndParts(F,db,target,extras,false);
      }
      message(`Replaced “${meta.title}” with the revised PDF.`);
     }else if(isSeed&&!Number(d.parts||0)){
      await F.setDoc(ref(d.id),meta);
      message(`Updated “${meta.title}”.`);
     }else{
      await F.updateDoc(ref(d.id),meta);
      message(`Saved changes to “${meta.title}”.`);
     }
     box.replaceChildren();
     q.value=types.value='';
     await refresh();
    }catch(err){
     if(createdRef){
      feedback.textContent='Upload failed — cleaning up incomplete files…';
      await cleanupDocAndParts(F,db,createdRef,written,true);
     }
     feedback.textContent='Could not save: '+errorMsg(err);
     form.inert=false;
    }
   };
  }
  root.onclick=async e=>{
   const btn=e.target.closest('[data-op]');
   if(!btn||btn.disabled)return;
   const op=btn.dataset.op,d=items.find(x=>x.id===btn.closest('[data-key]')?.dataset.key);
   if(op==='preview'&&d){openCoverPreview(d);return}
   btn.disabled=true;
   try{
    if(op==='read'&&d){
     message(`Opening “${d.title}”…`);
     const bytes=await fetchPdfBytes(d,F,ref);
     const url=d.url||URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
     message('');
     await openReader(d,bytes,url,!d.url);
    }else if(op==='download'&&d){
     message(`Preparing download for “${d.title}”…`);
     const bytes=await fetchPdfBytes(d,F,ref);
     const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
     const a=document.createElement('a');
     a.download=(slug(d.title)||'document')+'.pdf';
     a.href=url;
     a.click();
     setTimeout(()=>URL.revokeObjectURL(url),60000);
     message(`Downloaded “${d.title}”.`);
    }else if(admin&&catalogReady&&DB.allowed()){
     if(op==='add')editor(null,'add');
     else if(op==='edit'&&d)editor(d,'edit');
     else if(op==='replace'&&d)editor(d,'replace');
     else if(op==='restore'){
      message('Restoring Bylaws 2027 listing…');
      await F.setDoc(ref(seed.id),{title:seed.title,type:seed.type,description:seed.description});
      await refresh();
      message('Restored Rebirth Worship Bylaws 2027 to the public Library.');
     }else if(op==='remove'&&d){
      const promptMsg=d.id===seed.id
       ?'Remove the Bylaws 2027 listing from the public Library? You can restore the original bundled copy anytime.'
       :'Permanently remove “'+d.title+'” and its stored PDF file from the public Library?';
      if(confirm(promptMsg)){
       message(`Removing “${d.title}”…`);
       const target=ref(d.id);
       const indexes=Array.from({length:Number(d.parts||0)},(_,i)=>i);
       if(d.id===seed.id){
        if(indexes.length)await cleanupDocAndParts(F,db,target,indexes,false);
        await F.setDoc(target,{removed:true});
       }else{
        await cleanupDocAndParts(F,db,target,indexes,true);
       }
       el('#libEdit').replaceChildren();
       await refresh();
       message(d.id===seed.id?'Removed Bylaws 2027 from public view. You can restore it anytime above.':`Removed “${d.title}” and its stored PDF.`);
      }
     }
    }
   }catch(err){
    message('Unable to complete that action: '+errorMsg(err));
   }finally{
    btn.disabled=false;
   }
  };
 }
 return {page,mount,filter,merge,card,suggestedCategories,safeCover,chunkCount,isBylawsRemoved,categoryOptions,classifyPdfError};
})();
