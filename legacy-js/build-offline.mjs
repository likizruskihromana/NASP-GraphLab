import {readFile,writeFile} from 'node:fs/promises';
const load=path=>readFile(new URL(path,import.meta.url),'utf8');
const strip=source=>source.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
const isIPBrowser=`function isIP(s){if(/^\\d{1,3}(?:\\.\\d{1,3}){3}$/.test(s)&&s.split('.').every(x=>+x<=255&&String(+x)===x))return 4;try{if(s.includes(':')&&new URL('http://['+s+']/').hostname.startsWith('['))return 6}catch{}return 0;}`;
const data=strip(await load('./backend/data.mjs'));
const algorithms=strip(await load('./backend/algorithms.mjs'));
let analysis=strip(await load('./backend/analysis.mjs')).replaceAll('process.memoryUsage().heapUsed','(performance.memory?.usedJSHeapSize ?? 0)').replace('Promjena heap memorije na kraju poziva; nije mjerenje vršne memorije. GC može uticati na vrijednost.','Offline browser: približna promjena JS heap memorije ako browser pruža tu metriku; 0 znači da nije dostupna ili nema pozitivne promjene. Nije mjerenje vršne memorije.');
const graph=strip(await load('./frontend/graph.js'));
let app=strip(await load('./frontend/app.js'));
let raw='';try{raw=await load('./data/raw/OpenSSH_2k.log')}catch{}
const embedded='const LOCAL_RAW = '+JSON.stringify(raw).replaceAll('<','\\u003c')+';\n';
const localApi=`async function api(endpoint,b={}){await new Promise(r=>setTimeout(r,16));if(endpoint==='demo')return generate({scenario:'chain'});if(endpoint==='local-log'){if(!LOCAL_RAW)throw Error('Odaberite OpenSSH log ručno.');return {name:'OpenSSH_2k.log',raw:LOCAL_RAW}}if(endpoint==='parse')return {name:b.name||'Učitani podaci',...(b.format==='csv'?parseCSV(b.raw):parseLog(b.raw,+b.year,+b.offsetMinutes)),truth:null};if(endpoint==='generate')return generate(b);if(endpoint==='analyze')return analyze(b);if(endpoint==='benchmark')return benchmark(b);throw Error('Nepoznata akcija');}`;
app=app.replace(/^async function api\(endpoint,data\).*$/m,localApi);
const css=await load('./frontend/styles.css'),html=await load('./frontend/index.html');
const result=html.replace('<link rel="stylesheet" href="/styles.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="/app.js"></script>',()=>'<script type="module">\n'+isIPBrowser+'\n'+embedded+data+'\n'+algorithms+'\n'+analysis+'\n'+graph+'\n'+app+'\n</script>');
await writeFile(new URL('./GraphLab.html',import.meta.url),result,'utf8');
console.log('GraphLab.html: '+Buffer.byteLength(result)+' bytes. Otvara se direktno u browseru.');
