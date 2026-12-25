// Shared with the offline writer. Parse into inert template content. Rebuild only allowed nodes.
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
function https(x){try{let u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
function readLetter(raw){
 if(typeof raw!=='string'||raw.length>180000)throw Error('Use an HTML letter under 180,000 characters.');
 const t=document.createElement('template');t.innerHTML=raw;
 const root=t.content.querySelector('article')||t.content.querySelector('main')||t.content;
 const drop=['SCRIPT','STYLE','NOSCRIPT','SVG','MATH','TEMPLATE','FORM','INPUT','OBJECT','IFRAME','BUTTON','PICTURE','AUDIO','VIDEO','HEAD','TITLE','FOOTER','HEADER','NAV','H1'];
 const blocks=['P','DIV','SECTION','H2','H3','H4','UL','OL','LI','BLOCKQUOTE','ARTICLE','MAIN','TABLE','TR','TD'];
 let result=[],line={kind:'p',runs:[]};
 function finish(kind='p'){if(line.runs.some(r=>r.t.trim()))result.push(line);line={kind,runs:[]}}
 function walk(el,italic=false,link='',depth=0){
  if(depth>48)throw Error('Please simplify nested markup.');
  if(el.nodeType===3){const s=el.nodeValue.replace(/\s+/g,' ');if(s.trim()||line.runs.length)line.runs.push({t:s,i:italic,u:link});return}
  if(el.nodeType!==1||el.namespaceURI!=='http://www.w3.org/1999/xhtml'||drop.includes(el.tagName))return;
  const tag=el.tagName;
  if(tag==='BR'){finish();return}
  const block=blocks.includes(tag),kind=line.kind;
  if(block)finish(tag==='BLOCKQUOTE'?'blockquote':/^H[2-4]$/.test(tag)?'h2':tag==='LI'?'li':kind);
  for(const ch of el.childNodes)walk(ch,italic||['I','EM'].includes(tag),tag==='A'?https(el.getAttribute('href')):link,depth+1);
  if(block)finish(kind)
 }
 for(const n of root.childNodes)walk(n);finish();
 const meta={};for(const el of t.content.querySelectorAll('meta[name]')){
 const k=el.getAttribute('name').replace('seeds-','');if(['title','author','date','reference','summary','tone'].includes(k))meta[k]=el.getAttribute('content')||''}
 return {blocks:result,meta}
}
function cleanBlocks(blocks){
 return blocks.map(b=>{
 const tag=['h2','blockquote'].includes(b.kind)?b.kind:'p';
 const text=b.runs.map(r=>{const u=https(r.u),t=esc(r.t);const h=r.i?'<em>'+t+'</em>':t;return u?'<a href="'+esc(u)+'" rel="noopener noreferrer" target="_blank">'+h+'</a>':h}).join('');
 return '<'+tag+'>'+(b.kind==='li'?'• ':'')+text+'</'+tag+'>'
 }).join('\n')
}
function letterMarkup(raw){return cleanBlocks(readLetter(raw).blocks)}
function letterFile(data){
 const meta=['title','author','date','reference','summary','tone'].map(k=>'<meta name="seeds-'+k+'" content="'+esc(data[k])+'">').join('\n');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${meta}
<title>${esc(data.title)} | SEEDS</title><style>body{margin:0 auto;padding:6vw 6vw 9vw;max-width:680px;background:#fcf3e4;color:#2f1827;font:19px/1.75 Inter,sans-serif}header{border-top:8px solid #ff682e;padding:1em 0;border-bottom:1px solid}h1,h2,blockquote{font:italic 2.4em/1.05 Fraunces,serif;letter-spacing:-.04em}h2,blockquote{font-size:1.55em}blockquote{border-left:3px solid #ff682e;margin:2em 0;padding-left:1em}a{color:inherit}</style></head><body><header>SEEDS &nbsp; / &nbsp; BY REBIRTH WORSHIP<h1>${esc(data.title)}</h1>${esc(data.author)} · ${esc(data.date)} · ${esc(data.reference)}</header><article>${letterMarkup(data.html)}</article></body></html>`
}
function saveFile(name,body,mime='text/html'){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
