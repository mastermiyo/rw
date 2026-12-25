// Shared with the offline writer and contributor portal. Parse into inert template content. Rebuild only allowed nodes.
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
function https(x){try{let u=new URL(String(x||'').trim());return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
function safeImage(x){const s=String(x||'').trim();if(https(s))return https(s);return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]{1,160000}$/.test(s)?s:''}
function readLetter(raw){
 if(typeof raw!=='string'||raw.length>180000)throw Error('Use an HTML letter under 180,000 characters.');
 const t=document.createElement('template');t.innerHTML=raw;
 const root=t.content.querySelector('article')||t.content.querySelector('main')||t.content;
 const drop=['SCRIPT','STYLE','NOSCRIPT','SVG','MATH','TEMPLATE','FORM','INPUT','OBJECT','IFRAME','BUTTON','PICTURE','AUDIO','VIDEO','HEAD','TITLE','FOOTER','HEADER','NAV','H1','TEXTAREA','SELECT','EMBED'];
 const blocks=['P','DIV','SECTION','H2','H3','H4','UL','OL','LI','BLOCKQUOTE','ARTICLE','MAIN','TABLE','TR','TD'];
 let result=[],line={kind:'p',runs:[]};
 function finish(kind='p'){if(line.runs.some(r=>r.t.trim())||line.img)result.push(line);line={kind,runs:[]}}
 function walk(el,italic=false,bold=false,link='',depth=0){
  if(depth>48)throw Error('Please simplify nested markup.');
  if(el.nodeType===3){const s=el.nodeValue.replace(/\s+/g,' ');if(s.trim()||line.runs.length)line.runs.push({t:s,i:italic,b:bold,u:link});return}
  if(el.nodeType!==1||el.namespaceURI!=='http://www.w3.org/1999/xhtml'||drop.includes(el.tagName))return;
  const tag=el.tagName;
  if(tag==='BR'){finish();return}
  if(tag==='HR'){finish();result.push({kind:'hr',runs:[]});return}
  if(tag==='IMG'){
   const src=safeImage(el.getAttribute('src'));
   if(src&&!src.includes('pixel')){
    finish();
    result.push({kind:'img',src,alt:String(el.getAttribute('alt')||'').slice(0,220),runs:[]});
   }
   return
  }
  const block=blocks.includes(tag),kind=line.kind;
  if(block)finish(tag==='BLOCKQUOTE'?'blockquote':tag==='H3'?'h3':/^H[24]$/.test(tag)?'h2':tag==='LI'?'li':kind);
  for(const ch of el.childNodes)walk(ch,italic||['I','EM'].includes(tag),bold||['B','STRONG'].includes(tag),tag==='A'?https(el.getAttribute('href')):link,depth+1);
  if(block)finish(kind)
 }
 for(const n of root.childNodes)walk(n);finish();
 const meta={};
 const metaKeys=['title','subtitle','author','date','reference','summary','tone','bio','contact','onrepeat-title','onrepeat-artist','onrepeat-spotify','onrepeat-apple','onrepeat-youtube','onrepeat-other','onrepeat-note','verse-ref','verse-trans','verse-text','verse-note'];
 for(const el of t.content.querySelectorAll('meta[name]')){
  const k=(el.getAttribute('name')||'').replace(/^seeds-/,'');
  if(metaKeys.includes(k))meta[k]=el.getAttribute('content')||''
 }
 return {blocks:result,meta}
}
function cleanBlocks(blocks){
 return blocks.map(b=>{
  if(b.kind==='hr')return '<hr>';
  if(b.kind==='img'&&safeImage(b.src))return `<figure><img src="${esc(safeImage(b.src))}" alt="${esc(b.alt||'')}" loading="lazy">${b.alt?`<figcaption>${esc(b.alt)}</figcaption>`:''}</figure>`;
  const tag=['h2','h3','blockquote'].includes(b.kind)?b.kind:'p';
  const text=b.runs.map(r=>{
   const u=https(r.u),t=esc(r.t);
   let h=r.i?'<em>'+t+'</em>':t;
   if(r.b)h='<strong>'+h+'</strong>';
   return u?'<a href="'+esc(u)+'" rel="noopener noreferrer" target="_blank">'+h+'</a>':h
  }).join('');
  return '<'+tag+'>'+(b.kind==='li'?'• ':'')+text+'</'+tag+'>'
 }).join('\n')
}
function letterMarkup(raw){return cleanBlocks(readLetter(raw).blocks)}
function sanitizeInlineHtml(raw){if(!raw||!String(raw).trim())return '';try{return letterMarkup(String(raw))}catch{return ''}}
function letterFile(data){
 const fields=['title','subtitle','author','date','reference','summary','tone','bio','contact','onrepeat-title','onrepeat-artist','onrepeat-spotify','onrepeat-apple','onrepeat-youtube','onrepeat-other','onrepeat-note','verse-ref','verse-trans','verse-text','verse-note'];
 const meta=fields.filter(k=>data[k]).map(k=>'<meta name="seeds-'+k+'" content="'+esc(data[k])+'">').join('\n');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${meta}
<title>${esc(data.title)} | SEEDS</title><style>body{margin:0 auto;padding:6vw 6vw 9vw;max-width:680px;background:#fcf3e4;color:#2f1827;font:19px/1.75 Inter,sans-serif}header{border-top:8px solid #ff682e;padding:1em 0;border-bottom:1px solid}h1,h2,h3,blockquote{font:italic 2.4em/1.05 Fraunces,serif;letter-spacing:-.04em}h2,blockquote{font-size:1.55em}h3{font-size:1.3em}blockquote{border-left:3px solid #ff682e;margin:2em 0;padding-left:1em}figure{margin:2em 0}figure img{max-width:100%;height:auto}figcaption{font-size:.85em;opacity:.75;margin-top:.5em}a{color:inherit}</style></head><body><header>SEEDS &nbsp; / &nbsp; BY REBIRTH WORSHIP<h1>${esc(data.title)}</h1>${data.subtitle?'<p>'+esc(data.subtitle)+'</p>':''}${esc(data.author)} · ${esc(data.date)} ${data.reference?'· '+esc(data.reference):''}</header><article>${letterMarkup(data.html)}</article></body></html>`
}
function saveFile(name,body,mime='text/html'){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
