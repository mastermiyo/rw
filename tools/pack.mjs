import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8'),write=(p,t)=>fs.writeFileSync(p,t);
const url=(file,type)=>'data:'+type+';base64,'+fs.readFileSync('public/'+file).toString('base64');
const css=read('public/style.css').replace(/url\((fonts\/[^)]+)\)/g,(_,p)=>'url('+url(p,'font/ttf')+')');
const fonts=css.split('\n').filter(x=>x.startsWith('@font-face')&&!/font-family:(Poster|Cut)/.test(x)).join('\n');
const licenses='\n<!-- Font licenses \n'+['fraunces','dm-mono','inter'].map(k=>read('public/fonts/'+k+'/OFL.txt')).join('\n').replaceAll('--','- -')+'\n-->';
const shared=read('public/letters.js');
write('contributors/SEEDS-Writer.html',read('tools/writer.template').replace('/*TYPE*/',()=>fonts).replace('/*LETTERS*/',()=>shared)+licenses);
let marks=Object.fromEntries(fs.readdirSync('public/marks').map(f=>[f.slice(0,-4),url('marks/'+f,'image/svg+xml')]));
let html=read('public/index.html')
 .replace(/<base href="[^"]*">\s*/i,'')
 .replace(/<link rel="preload".*?>/g,'')
 .replace(/<link rel="canonical"[^>]*>\s*/i,'')
 .replace(/<link rel="apple-touch-icon"[^>]*>\s*/i,'')
 .replace(/<link rel="icon" href="\/og\/[^>]*>\s*/i,'')
 .replace(/<meta property="og:[^>]*>\s*/gi,'')
 .replace(/<meta name="twitter:[^>]*>\s*/gi,'')
 .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/i,'')
 .replace('/marks/Symbol.svg',marks.Symbol)
 .replace('marks/Symbol.svg',marks.Symbol)
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>');
html=html.replace(/<script src="(.*?)"><\/script>/g,(_,f)=>{
 let code=f==='config.js'?"const CONFIG={firebase:null,newsletter:''};":read('public/'+f);
 if(f==='start.js')code=code.replace('(async()=>{','window.addEventListener("DOMContentLoaded",async()=>{').replace('})()','})');
 if(f==='site.js')code='const ASSETS='+JSON.stringify(marks)+';\n'+code.replace('marks/${file}.svg','${ASSETS[file]}');
 return '<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>'
});
write('Rebirth-Worship.html',html+licenses);
const sample=vm.runInNewContext(read('public/samples.js')+'\nSAMPLE');
for(const x of sample.seeds){
 const doc=vm.runInNewContext(shared+'\nfunction letterMarkup(s){return s};letterFile(x)',{x});
 write('contributors/'+x.id+'.html',doc)
}

const paths=vm.runInNewContext(read('public/art.js')+';files');
const assets=Object.fromEntries(paths.map(p=>[p,url(p,({'pdf':'application/pdf','ttf':'font/ttf','svg':'image/svg+xml','txt':'text/plain'})[p.split('.').pop()])]));
write('Rebirth-Worship.html',html.replace(/<\/body><\/html>\s*$/,()=>'<script>const assets='+JSON.stringify(assets)+'</script></body></html>')+licenses);
