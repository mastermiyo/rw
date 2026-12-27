
window.addEventListener('hashchange',()=>{if(touched&&!isStudio()&&!preview&&$('#edit')){if(!confirm('Discard unapplied form edits?')){history.replaceState(null,'','#/studio');return}touched=false;editing=null}if(!isStudio()&&dirty&&!preview){notify('Unpublished edits are in Studio. Save before leaving.')}render()});
window.addEventListener('popstate',()=>{if(!location.hash.startsWith('#/'))render()});
window.addEventListener('beforeunload',e=>{if(dirty||touched){e.preventDefault();e.returnValue=true}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('header.open'))toggleNav()});
document.addEventListener('click',e=>{if($('header.open')&&e.target.closest('a'))toggleNav()});
$('#pop').addEventListener('close',()=>$('#inside').replaceChildren());
(async()=>{
 try{await DB.init()}catch(e){problem=e.message;notify('Live data unavailable. Showing the built-in edition.')}
 if(live.settings.motion==='Off')playing=false;
 await window.rwStyleReady;
 render();
 if(typeof rwBootTimer!=='undefined')clearTimeout(rwBootTimer);
 document.getElementById('rw-boot')?.remove()
})()

