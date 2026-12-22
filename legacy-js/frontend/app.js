import {GraphView} from './graph.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], content=$('#content');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('bs-BA',{maximumFractionDigits:d}):'—';
const pct=n=>Number.isFinite(n)?fmt(n*100,1)+'%':'—';
const names={overview:'Pregled',data:'Priprema podataka',generate:'Sintetički scenariji',bipartite:'Bipartitni graf',lab:'Algoritamska laboratorija',graph:'Graf sličnosti',groups:'Detekcija grupa',bench:'Eksperimenti',architecture:'Sigurnosna arhitektura',demo:'Vođena demonstracija'};
const methodNames={naive:'Naive Join',indexed:'Inverted Index',prefix:'Prefix Filtering'};
let state={page:'overview',data:null,result:null,config:{windowSeconds:300,method:'indexed',threshold:.5,minCommon:2,k:2,minGroup:3,groupMethod:'kcore',limit:5,positional:true,trace:true},algo:'indexed',step:0,masked:true, pending:null,bench:null,group:null,filter:'all',query:'',rowPage:0,arch:3,demo:0,demoPlaying:false};
let graphs=[],timer=null,demoTimer=null,loading=false;
const algoMeta={
  baseline:{name:'V0 · Threshold',complexity:'O(F + n)',lines:['Broji neuspjele događaje po IP adresi','Uporedi brojač s pragom','Izdvoji pojedinačne IP adrese']},
  naive:{name:'V1 · Naive Join',complexity:'O(n² · s)',lines:['Za svaki neuređeni IP par','Izračunaj presjek i uniju','Provjeri Jaccard i minimalni presjek','Dodaj granu ako je kriterij ispunjen']},
  indexed:{name:'V2 · Inverted Index',complexity:'O(r + Σ C(dᵤ,2) + C)',lines:['Konstruiši user → IP posting liste','Za svaki račun generiši IP parove','Ažuriraj brojač presjeka','Provjeri kriterije i dodaj granu']},
  prefix:{name:'V3 · Prefix Filtering',complexity:'O(r log s + kandidati + verifikacija)',lines:['Sortiraj račune istim globalnim poretkom','Izračunaj i indeksiraj prefikse','Odbaci nemoguće kandidate','Egzaktno provjeri i dodaj granu']},
  bfs:{name:'BFS',complexity:'O(n + m)',lines:['Odaberi neposjećen čvor','Dodaj ga u red i označi posjećenim','Obradi susjede iz reda','Završi povezanu komponentu']},
  dsu:{name:'Union-Find',complexity:'O((n+m) α(n))',lines:['Inicijalizuj parent i size','Pronađi predstavnike krajeva grane','Spoji manje stablo s većim','Grupiši po predstavniku']},
  kcore:{name:'V4 · K-Core',complexity:'O(n + m)',lines:['Izračunaj trenutne stepene','Dodaj čvorove sa stepenom < k u red','Ukloni čvor i ažuriraj susjede','Vrati preostali inducirani podgraf']},
  core:{name:'Core Numbers',complexity:'O(n + m)',lines:['Sortiraj čvorove u degree buckets','Obradi čvor v u rastućem redoslijedu','Premjesti susjede višeg stepena','Vrati core number svakog čvora']},
  peeling:{name:'V5 · Greedy Peeling',complexity:'O((n+u+r) log(n+u+r)) + kopije',lines:['Izračunaj težinski doprinos čvorova','Ukloni čvor minimalnog doprinosa','Ažuriraj prioritete susjeda','Sačuvaj podgraf najboljeg rezultata']},
  biclique:{name:'Similar-Biclique',complexity:'Iscrpna pretraga · do 12 IP',lines:['Enumeriši mali podskup IP čvorova','Presjekom odredi zajedničke račune','Provjeri sve parove IP adresa','Zadrži maksimalne similar-biclique strukture']}
};
async function api(endpoint,data){const res=await fetch('/api/'+endpoint,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const r=await res.json();if(!res.ok)throw Error(r.error||'Greška obrade');return r}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),5000)}
function stop(){clearInterval(timer);timer=null;clearInterval(demoTimer);demoTimer=null;state.demoPlaying=false}
function dispose(){graphs.forEach(g=>g.dispose());graphs=[]}
function mask(id){
  let s=String(id),prefix=s.startsWith('ip:')?'ip:':s.startsWith('user:')?'user:':'';
  if(prefix)s=s.slice(prefix.length);
  if(!state.masked)return s;
  const ips=state.ipMap||new Map(),us=state.userMap||new Map();
  return ips.get(s)||us.get(s)||s;
}
function masks(){
  state.ipMap=new Map([...new Set(state.data.events.map(e=>e.ip_address))].sort().map((v,i)=>[v,'IP-'+String(i+1).padStart(2,'0')]));
  state.userMap=new Map([...new Set(state.data.events.map(e=>e.username))].sort().map((v,i)=>[v,'U'+String(i+1).padStart(2,'0')]));
}
function maskedRaw(raw){if(!state.masked)return raw;let s=String(raw);for(const [k,v] of state.ipMap||[])s=s.split(k).join(v);return s.replace(/(for (?:invalid user )?|Invalid user |invalid user |user=)([^ \]\s]+)/g,(m,a,b)=>a+mask(b))}
function head(title,desc,action=''){return '<div class="page-head"><div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div><div class="header-actions">'+action+'</div></div>'}
function btn(label,id,kind='secondary'){return '<button class="'+kind+'" id="'+id+'">'+label+'</button>'}
function panel(title,body,small='',extra=''){return '<div class="panel '+extra+'"><div class="panel-title"><h2>'+esc(title)+'</h2><small>'+esc(small)+'</small></div>'+body+'</div>'}
function metrics(items){return '<div class="metrics">'+items.map(([k,v,note='',cl=''])=>'<div class="metric '+cl+'"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong>'+(note?'<em>'+esc(note)+'</em>':'')+'</div>').join('')+'</div>'}
function field(label,id,value,opts={}){return '<label class="field">'+esc(label)+'<input id="'+id+'" type="number" value="'+esc(value)+'" min="'+(opts.min??0)+'" max="'+(opts.max??1000000)+'" step="'+(opts.step??1)+'"></label>'}
function select(label,id,values,value){return '<label class="field">'+esc(label)+'<select id="'+id+'">'+values.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'}
function rows(obj){return '<div class="rows">'+Object.entries(obj).map(([k,v])=>'<div class="row"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div>'}
function chipList(values){return values.map(v=>'<span class="chip">'+esc(mask(v))+'</span>').join('')||'<span class="muted">—</span>'}
function barChart(items){
  const max=Math.max(1,...items.map(x=>x.value));return '<div class="bars">'+(items.length?items.map(x=>'<div class="bar-row"><span>'+esc(x.label)+'</span><div class="bar-track"><div class="bar-fill '+(x.warn?'warn':'')+'" style="width:'+100*x.value/max+'%"></div></div><span class="bar-number">'+fmt(x.value,2)+'</span></div>').join(''):'<div class="empty">Nema podataka.</div>')+'</div>';
}
function graphPanel(id,title,small='',className=''){return panel(title,'<div class="graph-shell '+className+'" id="'+id+'"></div><div class="legend"><span><i class="label-blue"></i>IP adresa</span><span><i class="label-teal"></i>Račun / grupa</span><span><i class="label-orange"></i>Sumnjiva grupa</span><span><i class="label-muted"></i>Uklonjeno</span></div>',small)}
function graph(id,options){const el=$('#'+id);if(!el)return null;const view=new GraphView(el,{label:mask,...options});graphs.push(view);return view}
function graphData(a=state.result,mode='normal'){
  const ids=a.ids,selected=state.group&&a.groups.find(g=>g.id===state.group);
  let keep=selected?selected.members:ids;
  if(keep.length>90)keep=keep.slice(0,90);
  const set=new Set(keep);return {nodes:keep.map(id=>({id,type:'ip'})),edges:a.edges.filter(e=>set.has(e.source)&&set.has(e.target)),groups:mode==='normal'?a.groups:[],widthLabel:ids.length>keep.length?'Prikaz '+keep.length+'/'+ids.length+' IP adresa':''};
}
function renderDetail(kind,o){
  const a=state.result,el=$('#detail');if(!el)return;
  if(kind==='edge'){
    const src=o.source.replace(/^ip:/,''),dst=o.target.replace(/^user:/,'');
    const common=(a.sets[src]||[]).filter(x=>(a.sets[dst]||[]).includes(x));
    el.innerHTML='<h3>'+esc(mask(src))+' — '+esc(mask(dst))+'</h3>'+rows(o.similarity===undefined?{'Tip veze':'IP → račun','Račun':mask(dst)}:{'Presjek':o.common,'Unija':o.union,'Jaccard':fmt(o.similarity,3),'Prag':state.config.threshold})+'<p class="hint">Zajednički računi</p>'+chipList(common);
  }else{
    const id=o.id.replace(/^(?:ip|user):/,'');
    if(o.type==='user'){
      const connected=Object.keys(a.sets).filter(ip=>a.sets[ip].includes(id));
      el.innerHTML='<h3>'+esc(mask(id))+'</h3>'+rows({'Tip':'Korisnički račun','Stepen':connected.length})+chipList(connected);
    }else{
      const group=a.groups.find(g=>g.members.includes(id));
      el.innerHTML='<h3>'+esc(mask(id))+'</h3>'+rows({'Tip':'IP adresa','Broj računa':(a.sets[id]||[]).length,'Core number':a.coreNumbers[id]??'—','Grupa':group?'G'+group.id:'—'})+'<p class="hint">Ciljani računi</p>'+chipList(a.sets[id]||[]);
    }
  }
}
function connectGraph(view){return view}
async function refresh(paint=true){
  if(!state.data)return;loading=true;
  try{state.result=await api('analyze',{events:state.data.events,truth:state.data.truth,...state.config});state.config.windowStart=state.result.activeWindow?.start;state.step=0;if(paint)render()}
  catch(e){toast(e.message)}finally{loading=false}
}
async function setData(d){state.data=d;state.config.windowStart=undefined;state.group=null;state.rowPage=0;state.bench=null;state.pending=null;masks();await refresh(false);render()}
function go(p){stop();state.page=p;state.group=null;state.step=0;render()}
function bind(id,fn){const el=$('#'+id);if(el)el.onclick=fn}
function configControls(includeGroup=true){
  const c=state.config;
  return '<div class="panel panel-body" style="margin-bottom:13px"><div class="controls" style="margin:0">'+select('Konstrukcija','method',[['naive','Naive Join'],['indexed','Inverted Index'],['prefix','Prefix Filtering']],c.method)+field('Jaccard prag','threshold',c.threshold,{min:.01,max:1,step:.01})+field('Min. zajedničkih','minCommon',c.minCommon,{min:1,max:100})+(includeGroup?select('Grupisanje','groupMethod',[['kcore','K-Core + BFS'],['bfs','Connected Components'],['dsu','Union-Find']],c.groupMethod)+field('k','k',c.k,{min:0,max:100})+field('Min. grupa','minGroup',c.minGroup,{min:1,max:100}):'')+btn('Primijeni','apply','primary')+'</div></div>';
}
function bindConfig(){
  bind('apply',async()=>{
    stop();const c=state.config;for(const k of ['method','groupMethod'])if($('#'+k))c[k]=$('#'+k).value;
    for(const k of ['threshold','minCommon','k','minGroup'])if($('#'+k))c[k]=Number($('#'+k).value);
    if(!(c.threshold>0&&c.threshold<=1)){toast('Prag mora biti između 0 i 1.');return}
    $('#apply').disabled=true;$('#apply').textContent='Računam…';await refresh();
  });
}
function timeline(){
  const ws=state.result.windows,max=Math.max(1,...ws.map(w=>w.failed));
  return panel('Vremenski prozori','<div class="panel-body"><div class="formrow">'+field('Dužina prozora (s)','windowSeconds',state.config.windowSeconds,{min:1,max:604800})+btn('Podijeli','resegment')+'</div><div class="timeline">'+ws.map((w,i)=>'<button class="timebar '+(state.config.windowStart===w.start?'active':'')+'" title="'+esc(w.start+' · '+w.failed+' neuspjelih')+'" style="height:'+Math.max(6,100*w.failed/max)+'%" data-window="'+i+'"></button>').join('')+'</div><div class="timeline-label"><span>'+esc(ws[0]?.start?.slice(11,19)||'—')+'</span><span>'+fmt(ws.length)+' prozora</span><span>'+esc(ws.at(-1)?.end?.slice(11,19)||'—')+'</span></div><p class="hint">Odabran: '+esc(state.result.activeWindow?.start?.replace('T',' ').slice(0,19)||'—')+' UTC</p></div>');
}
function bindTimeline(){bind('resegment',async()=>{state.config.windowSeconds=Number($('#windowSeconds').value);state.config.windowStart=undefined;await refresh()});$$('[data-window]').forEach(el=>el.onclick=async()=>{state.config.windowStart=state.result.windows[Number(el.dataset.window)].start;await refresh()})}
function overview(){
  const a=state.result,b=a.baseline.counts,bar=Object.entries(b).map(([id,v])=>({label:mask(id),value:v,warn:v>=state.config.limit}));
  content.innerHTML=head('Otkrivanje koordinisanih prijava','Od autentifikacijskog događaja do potencijalno koordinisane grupe.',btn('▶ Pokreni demonstraciju','startDemo','primary'))+
    metrics([['Logovi',fmt(state.data.stats.raw),'redova u datasetu'],['IP adrese u prozoru',a.ids.length,'neuspješne prijave'],['Graf sličnosti',a.edges.length,'grana'],['Sumnjive grupe',a.groups.length,'prema trenutnom kriteriju','orange']])+
    '<div class="overview-main">'+panel('Pojedinačna detekcija',barChart(bar)+'<div class="panel-body hint">Prag '+state.config.limit+' događaja. Brojanje ne pokazuje koji izvori ciljaju iste račune.</div>','V0 · brojači')+graphPanel('overviewGraph','Grafovska detekcija','Zajednički ciljani računi','compact')+'</div>'+
    '<h2 style="font-size:15px;margin:22px 0 5px">Tok analize</h2><div class="flow">'+[['Podaci','Sirovi → čisti','data'],['Bipartitni graf','IP ↔ korisnici','bipartite'],['Similarity Join','Konstrukcija grafa','lab'],['K-Core','Kohezivno jezgro','groups'],['Rezultati','Poređenje algoritama','bench']].map((x,i)=>'<button data-go="'+x[2]+'">'+(i+1)+'. '+x[0]+'<small>'+x[1]+'</small></button>'+(i<4?'<span class="arrow">→</span>':'')).join('')+'</div>';
  graph('overviewGraph',graphData());bind('startDemo',()=>go('demo'));$$('[data-go]').forEach(el=>el.onclick=()=>go(el.dataset.go));
}
function dataPage(){
  const d=state.data,s=d.stats,p=state.pending;
  const filtered=d.rows.filter(r=>(state.filter==='all'||r.kind===state.filter)&&(!state.query||maskedRaw(r.raw).toLowerCase().includes(state.query.toLowerCase())));
  const visible=filtered.slice(state.rowPage*50,state.rowPage*50+50);
  content.innerHTML=head('Priprema podataka','Klasificiraj sirove logove i izdvoji eksplicitne autentifikacijske ishode.',btn('Izvezi čisti CSV','exportCSV'))+
    '<div class="upload-zone"><div><strong>'+esc(p?p.name:'Učitaj OpenSSH ili CSV')+'</strong><small>'+esc(p?'Fajl je spreman za čišćenje. Original ostaje nepromijenjen.':'Odaberi lokalni .log / .csv ili učitaj OpenSSH iz data/raw foldera.')+'</small></div><div class="header-actions"><input type="file" id="upload" accept=".log,.txt,.csv" hidden>'+btn('Odaberi fajl','choose')+btn('Lokalni OpenSSH','localLog')+'</div></div>'+
    '<div class="controls" style="margin:14px 0">'+field('Pretpostavljena godina','year',p?.year||2000,{min:1900,max:2100})+field('UTC pomak u minutama','offset',p?.offset||0,{min:-840,max:840})+btn('Očisti podatke','clean','primary')+'</div>'+
    (p?panel('Učitani sirovi redovi','<pre class="code" style="max-height:180px">'+esc(p.raw.split(/\r?\n/).slice(0,8).map(maskedRaw).join('\n'))+'</pre>','Pregled prije čišćenja'):'')+
    metrics([['Sirovi redovi',s.raw],['Prihvaćeni zapisi',s.accepted,'normalizirani'],['Neuspjele prijave',s.failed,'uz multiplicitet','orange'],['Uspješne prijave',s.success]])+
    '<div class="cols">'+panel('Klasifikacija logova','<div class="panel-body"><div class="flow"><button>Sirovi zapisi<small>'+s.raw+'</small></button><span class="arrow">→</span><button>Prihvaćeni<small>'+s.accepted+'</small></button><span class="arrow">→</span><button>Servisni / neprepoznati<small>'+(s.service+s.unrecognized)+'</small></button></div>'+rows({'IP adrese':s.ips,'Korisnički računi':s.accounts,'Servisne poruke':s.service,'Neprepoznati':s.unrecognized})+'</div>')+
    panel('Pravila parsera','<div class="panel-body smalltext"><strong>Eksplicitni ishod</strong><p>Failed / Accepted zapisi. PAM i Invalid user ne broje se kao dodatna prijava.</p><strong>Zbirni zapisi</strong><p>Čuva se multiplicitet na vremenu zapisa, bez izmišljanja zasebnih vremena.</p>'+ (d.assumptions?'<div class="notice">Pretpostavljena godina '+d.assumptions.year+'; UTC pomak '+d.assumptions.offsetMinutes+' min.</div>':'')+'</div>')+'</div>'+
    '<div style="height:14px"></div>'+panel('Sirovi i normalizirani zapisi','<div class="panel-body"><div class="controls" style="margin-bottom:0">'+select('Tip','rowFilter',[['all','Svi'],['failed','Neuspjeli'],['success','Uspješni'],['service','Servisni'],['unrecognized','Neprepoznati']],state.filter)+'<label class="field">Pretraga<input type="search" id="rowSearch" value="'+esc(state.query)+'" placeholder="IP, račun, tip…"></label>'+btn('Traži','searchRows')+'</div></div><div class="table-scroll"><table><thead><tr><th>#</th><th>Vrsta</th><th>Sirovi zapis</th><th>Normalizirani podatak</th></tr></thead><tbody>'+visible.map(r=>'<tr><td>'+r.line+'</td><td><span class="type '+r.kind+'">'+esc(r.kind)+'</span></td><td class="mono break">'+esc(maskedRaw(r.raw))+'</td><td class="break">'+(r.event?esc(mask(r.event.ip_address)+' · '+mask(r.event.username)+' · '+r.event.login_status+' ×'+r.event.event_count):esc(r.note))+'</td></tr>').join('')+'</tbody></table></div><div class="step-controls">'+btn('Prethodna','prevRows')+btn('Sljedeća','nextRows')+'<span class="step-label">'+fmt(filtered.length)+' rezultata · str. '+(state.rowPage+1)+'</span></div>');
  bind('choose',()=>$('#upload').click());$('#upload').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>10_000_000){toast('Odabrani fajl prelazi 10 MB.');return}state.pending={name:f.name,raw:await f.text(),format:f.name.toLowerCase().endsWith('.csv')?'csv':'log'};render()};
  bind('localLog',async()=>{try{state.pending={...await api('local-log'),format:'log'};render()}catch(e){toast(e.message)}});
  bind('clean',async()=>{if(!state.pending){toast('Prvo odaberi sirovi fajl.');return}try{const p=state.pending;$('#clean').disabled=true;await setData(await api('parse',{...p,year:+$('#year').value,offsetMinutes:+$('#offset').value}));toast('Čišćenje završeno.')}catch(e){toast(e.message);render()}});
  bind('searchRows',()=>{state.query=$('#rowSearch').value;state.filter=$('#rowFilter').value;state.rowPage=0;render()});$('#rowFilter').onchange=()=>{state.filter=$('#rowFilter').value;state.rowPage=0;render()};
  bind('prevRows',()=>{state.rowPage=Math.max(0,state.rowPage-1);render()});bind('nextRows',()=>{if((state.rowPage+1)*50<filtered.length)state.rowPage++;render()});
  bind('exportCSV',()=>{const fields=['timestamp','ip_address','username','login_status','event_count','source_line'];const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv=[fields.join(','),...d.events.map(e=>fields.map(f=>q(e[f])).join(','))].join('\n');download('cleaned_auth_events.csv',csv,'text/csv')});
}
function download(name,text,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function generatorPage(){
  const scenarios=[['chain','Tranzitivno povezivanje','Trougao i slabi rep'],['simple','Jedna grupa','Osnovni primjer'],['multiple','Više grupa','Nezavisne komponente'],['bridge','Kohezivne grupe','Most može preživjeti k-core'],['popular','Popularan račun','Veliki broj kandidata'],['random','Konfigurabilni skup','Kontrola veličine i raspodjele']];
  content.innerHTML=head('Sintetički scenariji','Kontrolisani offline zapisi s odvojenim oznakama stvarnih članova.')+
    '<div class="three">'+scenarios.map(([id,title,desc])=>'<div class="panel panel-body"><h3 style="margin:0 0 8px;font-size:15px">'+title+'</h3><p class="hint">'+desc+'</p><button data-scenario="'+id+'" class="secondary">Učitaj scenario</button></div>').join('')+'</div><div style="height:15px"></div>'+
    panel('Parametri generatora','<div class="panel-body"><div class="fields">'+field('IP adrese','gIps',80,{min:1,max:3000})+field('Računi','gAccounts',60,{min:2,max:10000})+field('Događaji','gEvents',1000,{min:1,max:50000})+field('Broj grupa','gGroups',3,{min:0,max:100})+field('Veličina grupe','gSize',5,{min:2,max:100})+field('Preklapanje (0–1)','gOverlap',.8,{min:0,max:1,step:.1})+field('Popularnost (0–1)','gPop',.1,{min:0,max:1,step:.1})+field('Pozadina (0–1)','gBack',.3,{min:0,max:1,step:.1})+field('Trajanje (sek.)','gDuration',240,{min:1,max:86400})+field('Random seed','gSeed',42,{min:0,max:999999})+'</div><div class="divider"></div>'+btn('Generiši i analiziraj','gen','primary')+'</div>')+
    '<div class="notice">Ground truth se koristi samo za evaluaciju. Generisani događaji nikad se ne šalju stvarnim servisima.</div>';
  $$('[data-scenario]').forEach(el=>el.onclick=async()=>{await setData(await api('generate',{scenario:el.dataset.scenario}));toast('Učitan scenario: '+el.dataset.scenario)});
  bind('gen',async()=>{try{await setData(await api('generate',{scenario:'random',ips:+$('#gIps').value,accounts:+$('#gAccounts').value,events:+$('#gEvents').value,groups:+$('#gGroups').value,groupSize:+$('#gSize').value,overlap:+$('#gOverlap').value,popularity:+$('#gPop').value,background:+$('#gBack').value,duration:+$('#gDuration').value,seed:+$('#gSeed').value}));toast('Sintetički dataset generisan.')}catch(e){toast(e.message)}});
}
function bipartitePage(){
  const a=state.result,b=a.bipartite,ns=b.nodes.slice(0,100),keep=new Set(ns.map(n=>n.id)),es=b.edges.filter(e=>keep.has(e.source)&&keep.has(e.target));
  content.innerHTML=head('Bipartitni graf','Jedinstvene veze između izvora i korisničkih računa u odabranom prozoru.')+metrics([['IP adrese',a.ids.length],['Računi',a.accounts.length],['Jedinstvene veze',b.edges.length],['Vremenski prozor',state.config.windowSeconds+' s']])+
    '<div class="cols">'+graphPanel('bi','IP adrese ↔ korisnički računi',ns.length<b.nodes.length?'Filtrirani prikaz '+ns.length+'/'+b.nodes.length:'Klikni čvor ili granu','tall')+
    '<div class="stack">'+timeline()+panel('Detalji','<div id="detail" class="panel-body hint">Odaberi IP adresu ili korisnički račun za prikaz susjedstva.</div>')+'</div></div>';
  graph('bi',{nodes:ns,edges:es,layout:'bipartite',onSelect:renderDetail});bindTimeline();
}
function graphPage(groupsPage=false){
  const a=state.result, title=groupsPage?'Detekcija grupa':'Graf sličnosti';
  content.innerHTML=head(title,groupsPage?'Grupe koje zadovoljavaju definisane kriterije. Nalaz nije potvrđeni napad.':'Metode konstrukcije grafa i grupisanja su nezavisne.')+configControls()+
    metrics([['IP adrese',a.ids.length],['Grane',a.edges.length],['Kandidatski parovi',fmt(a.counts.candidates)],['Grupe',a.groups.length,'min. '+state.config.minGroup+' člana','orange']])+
    '<div class="cols">'+graphPanel('finalGraph',state.group?'Odabrana grupa G'+state.group:'Konačni graf',methodNames[state.config.method]+' · '+state.config.groupMethod,'tall')+
    '<div class="stack">'+panel('Pronađene grupe','<div class="panel-body">'+(a.groups.length?a.groups.map(g=>'<div class="group-card '+(state.group===g.id?'selected':'')+'" data-group="'+g.id+'"><strong>Grupa G'+g.id+' · '+g.members.length+' IP</strong><small>'+g.edges+' grana · gustina '+fmt(g.density,2)+'</small><div style="margin-top:6px">'+chipList(g.members)+'</div><small>Zajednički računi: '+esc(g.shared.map(mask).join(', ')||'—')+'</small></div>').join(''):'<div class="empty">Nema grupa koje zadovoljavaju kriterije.</div>')+(state.group?btn('Prikaži sve','allGroups'):'')+'</div>')+
    panel('Detalji odabira','<div class="panel-body" id="detail"><p class="hint">Klikni čvor ili granu na grafu.</p></div>')+
    (a.metrics?panel('Sintetička evaluacija','<div class="panel-body">'+rows({'Precision':pct(a.metrics.precision),'Recall':pct(a.metrics.recall),'F1':pct(a.metrics.f1),'FPR':pct(a.metrics.fpr),'TP / FP / FN':a.metrics.tp+' / '+a.metrics.fp+' / '+a.metrics.fn})+'</div>'):panel('Evaluacija','<div class="panel-body hint">Dataset nema pouzdane oznake grupa; Precision / Recall se ne računaju.</div>'))+'</div></div>';
  const view=graph('finalGraph',{...graphData(),onSelect:renderDetail});
  if(state.config.groupMethod==='kcore')view.setState({removed:a.removed,degree:a.coreNumbers});
  bindConfig();$$('[data-group]').forEach(el=>el.onclick=()=>{state.group=Number(el.dataset.group);render()});bind('allGroups',()=>{state.group=null;render()});
}
let labView=null;
function labSteps(){
  const a=state.result;
  if(state.algo==='baseline')return a.baseline.steps;
  if(state.algo==='peeling')return a.peeling?.steps||[];
  if(state.algo==='biclique')return a.bicliques?.steps||[];
  return a.steps[ ['naive','indexed','prefix'].includes(state.algo)?'join':state.algo]||[];
}
function stepLine(op){
  if(['ADD_EDGE','COMPONENT','CORE_NUMBER'].includes(op))return 3;
  if(['VERIFY_CANDIDATE','POSITION_REJECT','LENGTH_REJECT','REMOVE_NODE','VISIT_NODE','UNION','PEEL'].includes(op))return 2;
  if(['UPDATE_COUNTER','POSTING_LIST','COUNT','PREFIX'].includes(op))return 1;
  return 0;
}
function formatVar(v){
  if(typeof v==='string')return mask(v);
  if(Array.isArray(v))return '['+v.slice(0,22).map(formatVar).join(', ')+(v.length>22?', …':'')+']';
  if(v&&typeof v==='object')return Object.entries(v).slice(0,25).map(([k,x])=>mask(k)+': '+formatVar(x)).join(' · ')+(Object.keys(v).length>25?' …':'');
  return typeof v==='number'?fmt(v,4):String(v??'—');
}
function updateStep(){
  const steps=labSteps(),total=steps.length,idx=Math.min(state.step,Math.max(0,total-1)),s=steps[idx];
  if(!$('#stepDetail'))return;
  $('#stepCount').textContent=total?(idx+1)+' / '+total:'0 koraka';
  $('#stepSlider').value=idx;
  if(!s){$('#stepDetail').innerHTML='<div class="notice">Međukoraci nisu dostupni za ovaj veliki ili prazan graf. Odaberi manji vremenski prozor ili demo scenario.</div>';labView?.setState();return}
  const v=s.variables||{},join=['naive','indexed','prefix'].includes(state.algo);
  const shown=join?new Set(steps.slice(0,idx+1).flatMap(x=>x.activeEdges||[])):null;
  if(labView)labView.setState({active:s.activeNodes,removed:s.removedNodes,visibleEdges:shown,degree:state.algo==='kcore'||state.algo==='core'?v.degree:null});
  let visual='';
  if(Array.isArray(v.a)&&Array.isArray(v.b)){
    const common=new Set(v.a.filter(x=>v.b.includes(x)));
    visual='<div class="pair-sets">'+[v.a,v.b].map((a,i)=>'<div class="pair-set"><h4>'+esc(mask(s.activeNodes[i]))+'</h4>'+a.map(x=>'<span class="token '+(common.has(x)?'shared':'')+'">'+esc(mask(x))+'</span>').join('')+'</div>').join('')+'</div>';
  }else if(v.prefix&&v.set)visual='<div style="margin:8px 0">'+v.set.map(x=>'<span class="token '+(v.prefix.includes(x)?'prefix':'')+'">'+esc(mask(x))+'</span>').join('')+'</div>';
  else if(v.queue)visual='<p class="hint">Red</p><div>'+chipList(v.queue)+'</div>';
  else if(v.parent)visual='<p class="hint">Parent → predstavnik</p><div class="code">'+Object.entries(v.parent).map(([x,y])=>esc(mask(x)+' → '+mask(y))).join('<br>')+'</div>';
  $('#stepDetail').innerHTML='<div class="step-operation">'+esc(s.operation)+'</div><div class="step-explanation">'+esc(s.explanation)+'</div>'+visual+'<div class="variable-list">'+Object.entries(v).map(([key,val])=>'<div class="vrow"><b>'+esc(key)+'</b>'+esc(formatVar(val))+'</div>').join('')+'</div>';
  $$('.pseudocode li').forEach((el,i)=>el.classList.toggle('current',i===stepLine(s.operation)));
  $$('[data-matrix]').forEach(el=>el.classList.toggle('active',s.activeNodes.includes(el.dataset.a)&&s.activeNodes.includes(el.dataset.b)));
}
function labPage(){
  const a=state.result,meta=algoMeta[state.algo],steps=labSteps(),ids=a.ids;
  const graphOptions=state.algo==='peeling'&&a.peeling?{nodes:a.peeling.vertices.map(id=>({id,type:id.startsWith('user:')?'user':'ip'})),edges:a.peeling.edges,layout:'bipartite'}:state.algo==='biclique'&&a.bicliques&&!a.bicliques.limited?{...a.bipartite,layout:'bipartite'}:graphData(a,'plain');
  const mat=state.algo==='naive'&&ids.length<=12?panel('Matrica sličnosti','<div class="matrix"><table><thead><tr><th></th>'+ids.map(id=>'<th>'+esc(mask(id))+'</th>').join('')+'</tr></thead><tbody>'+ids.map(x=>'<tr><th>'+esc(mask(x))+'</th>'+ids.map(y=>{const A=a.sets[x],B=a.sets[y],c=A.filter(u=>B.includes(u)).length,v=c/(A.length+B.length-c||1);return '<td data-matrix data-a="'+esc(x)+'" data-b="'+esc(y)+'" class="'+(v>=state.config.threshold&&x!==y?'hot':'')+'">'+fmt(v,2)+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>'):'';
  content.innerHTML=head('Algoritamska laboratorija','Stvarni međukoraci izvršavanja nad trenutno odabranim prozorom.')+
    '<div class="algo-toolbar">'+Object.entries(algoMeta).map(([id,m])=>'<button class="'+(state.algo===id?'selected':'secondary')+'" data-algo="'+id+'">'+m.name+'</button>').join('')+'</div>'+
    '<div class="lab-grid"><div class="stack">'+panel(meta.name,'<div class="graph-shell tall" id="labGraph"></div><div class="step-controls">'+btn('▶ Pokreni','play','primary')+btn('Ⅱ Pauza','pause')+btn('‹','back')+btn('›','next')+btn('Reset','resetSteps')+'<label class="field" style="max-width:95px">Brzina<select id="speed"><option value="1000">Sporo</option><option value="480" selected>Normalno</option><option value="160">Brzo</option></select></label><span class="step-label" id="stepCount"></span><input type="range" class="step-range" id="stepSlider" min="0" max="'+Math.max(0,steps.length-1)+'" value="'+state.step+'"></div>',meta.complexity)+mat+'</div>'+
    '<div class="stack">'+panel('Trenutna operacija','<div id="stepDetail" class="panel-body"></div>')+panel('Pseudokod','<div class="panel-body"><ol class="pseudocode">'+meta.lines.map((l,i)=>'<li>'+(i+1)+'. '+esc(l)+'</li>').join('')+'</ol></div>')+panel('Izvršavanje','<div class="panel-body">'+rows({'Mogući parovi':fmt(a.counts.possible),'Kandidati':fmt(a.counts.candidates),'Verifikacije':fmt(a.counts.verifications),'Ažuriranja indeksa':fmt(a.counts.postingUpdates),'Konstrukcija grafa':fmt(a.runtime,3)+' ms'})+(a.traceCapped?'<p class="hint">Prikaz koraka ograničen, rezultat grafa je potpun.</p>':'')+'</div>')+'</div></div>';
  labView=graph('labGraph',graphOptions);updateStep();
  $$('[data-algo]').forEach(el=>el.onclick=async()=>{stop();state.algo=el.dataset.algo;state.step=0;if(['naive','indexed','prefix'].includes(state.algo)){state.config.method=state.algo;await refresh()}else render()});
  bind('play',()=>{clearInterval(timer);timer=setInterval(()=>{if(state.step>=labSteps().length-1){clearInterval(timer);timer=null;return}state.step++;updateStep()},Number($('#speed').value))});
  bind('pause',()=>{clearInterval(timer);timer=null});bind('back',()=>{state.step=Math.max(0,state.step-1);updateStep()});bind('next',()=>{state.step=Math.min(Math.max(0,steps.length-1),state.step+1);updateStep()});bind('resetSteps',()=>{clearInterval(timer);state.step=0;updateStep()});$('#stepSlider').oninput=e=>{state.step=Number(e.target.value);updateStep()};
}
function benchPage(){
  const b=state.bench;
  let shown='<div class="panel empty">Pokreni mjerenje. Grafikoni će prikazati isključivo izmjerene rezultate.</div>';
  if(b){
    const Rs=b.results,charts=[['Vrijeme konstrukcije (ms)','median'],['Jedinstveni kandidati','candidates'],['Ažuriranja posting parova','postingUpdates'],['Promjena heap memorije (KiB)','heapDelta'],['Ubrzanje prema Naive Join','speedup']];
    shown='<div class="notice">'+(Rs.every(r=>r.equivalent)?'Provjera prošla: sve metode daju identičan graf.':'Razlika u grafovima — provjeri algoritme.')+' · '+b.repeats+' ponavljanja po konfiguraciji. '+esc(b.memoryNote)+'</div>'+
      '<div class="cols equal">'+charts.map(([title,key])=>{const max=Math.max(.00001,...Rs.map(r=>(key==='heapDelta'?r[key]/1024:r[key])||0));return panel(title,'<div class="chart hchart">'+Rs.map(r=>{const v=(key==='heapDelta'?r[key]/1024:r[key])||0;return '<div><span>'+esc(r.case)+' · '+esc(methodNames[r.method])+'</span><div class="bar-track"><div class="bar-fill" style="background:'+({naive:'#86a3c4',indexed:'#55c7b3',prefix:'#cfa879'}[r.method])+';width:'+100*v/max+'%"></div></div><strong>'+fmt(v,3)+'</strong></div>'}).join('')+'</div>')}).join('')+'</div>'+
      '<div style="height:15px"></div>'+panel('Izmjereni rezultati','<div class="table-scroll"><table><thead><tr><th>Skup</th><th>Metoda</th><th>IP</th><th>Medijan ms</th><th>Kandidati</th><th>Grane</th><th>Isti graf</th><th>Speedup</th></tr></thead><tbody>'+Rs.map(r=>'<tr><td>'+esc(r.case)+'</td><td>'+esc(methodNames[r.method])+'</td><td>'+r.ips+'</td><td>'+fmt(r.median,4)+'</td><td>'+fmt(r.candidates)+'</td><td>'+r.edges+'</td><td class="'+(r.equivalent?'ok':'error')+'">'+(r.equivalent?'Da':'Ne')+'</td><td>'+fmt(r.speedup,2)+'×</td></tr>').join('')+'</tbody></table></div><div class="panel-body">'+btn('Izvezi JSON','benchExport')+'</div>');
  }
  if(b?.quality){
    const qualityChart=(title,records,key)=>panel(title,'<div class="chart"><div class="legend"><span><i class="label-teal"></i>Precision</span><span><i class="label-blue"></i>Recall</span><span><i class="label-orange"></i>F1</span></div>'+records.map(r=>'<div style="display:grid;grid-template-columns:55px 1fr;gap:7px;align-items:center;padding:8px 0;border-top:1px solid #263545"><span class="mono muted">'+key+'='+r[key]+'</span><div>'+['precision','recall','f1'].map((m,i)=>'<div style="display:flex;gap:6px;align-items:center;margin:3px 0"><div class="bar-track" style="flex:1;height:8px"><div class="bar-fill" style="width:'+100*(r[m]||0)+'%;background:'+['#55d2c2','#73aaff','#f6b358'][i]+'"></div></div><span style="font:10px Consolas;min-width:37px;text-align:right">'+pct(r[m])+'</span></div>').join('')+'</div></div>').join('')+'<p class="hint">Odabrani sintetički prozor, minimalna grupa 3. Za promjenu τ koristi se k=2; za promjenu k koristi se trenutni τ.</p></div>');
    shown+='<div style="height:15px"></div><div class="cols equal">'+qualityChart('Utjecaj praga sličnosti',b.quality.thresholds,'tau')+qualityChart('Utjecaj k-core parametra',b.quality.cores,'k')+'</div>';
  }
  content.innerHTML=head('Eksperimentalno poređenje','Mjerenje bez animacija, trace događaja ili crtanja grafa.')+
    '<div class="panel panel-body"><div class="controls" style="margin:0">'+select('Eksperiment','benchMode',[['current','Odabrani prozor'],['scale','Skalabilnost: 50–800 IP'],['popularity','Utjecaj popularnih računa']], 'current')+field('Ponavljanja','repeats',3,{min:1,max:5})+field('Seed','benchSeed',42,{min:0,max:999999})+btn('Pokreni benchmark','runBench','primary')+'</div></div><div style="height:13px"></div>'+shown;
  bind('runBench',async()=>{try{const el=$('#runBench');el.disabled=true;el.textContent='Mjerenje…';state.bench=await api('benchmark',{events:state.data.events,truth:state.data.truth,windowSeconds:state.config.windowSeconds,windowStart:state.config.windowStart,threshold:state.config.threshold,minCommon:state.config.minCommon,repeats:+$('#repeats').value,seed:+$('#benchSeed').value,scale:$('#benchMode').value==='scale',popularity:$('#benchMode').value==='popularity'});render()}catch(e){toast(e.message);render()}});
  bind('benchExport',()=>download('benchmark-results.json',JSON.stringify(state.bench,null,2),'application/json'));
}
const architecture=[
 ['Autentifikacijski zahtjevi','Klijentski izvori','Hipotetički','Korisnički zahtjevi prema autentifikacijskom servisu.','Zahtjev','Zahtjev'],
 ['SSH / autentifikacijski servis','Stvarni servis','Hipotetički','Generiše zapis o uspješnoj ili neuspješnoj autentifikaciji.','Zahtjev','Auth log'],
 ['Log Collector','Prikupljanje zapisa','Hipotetički','Prikuplja zapise s autorizovanih izvora i predaje ih parseru.','Auth logovi','Sirovi logovi'],
 ['GraphLab · naš algoritam','Implementirano','Implementirano','Normalizira događaje, grupiše ih u vremenske prozore, konstruiše bipartitni i similarity graf te detektuje kohezivne grupe.','Normalizirani događaji / logovi','Potencijalno koordinisana grupa'],
 ['SIEM / sigurnosni analitičar','Daljnja analiza','Hipotetički','Prima nalaz na procjenu. Grafovska sličnost sama ne potvrđuje incident.','Sigurnosni nalaz','Nezavisna procjena']
];
function archHTML(){const [title,sub,status,desc,input,output]=architecture[state.arch];return '<div class="arch-grid">'+panel('Tok sigurnosnih zapisa','<div class="arch-diagram">'+architecture.map((x,i)=>'<button data-arch="'+i+'" class="arch-node '+(i===3?'ours ':'')+(i===state.arch?'active':'')+'">'+esc(x[0])+'<small>'+esc(x[1])+' · '+esc(x[2])+'</small>'+(i===3?'<div class="arch-inner"><span>Parser</span><span>Vremenski prozori</span><span>Bipartitni graf</span><span>Similarity Join</span><span>K-Core</span></div>':'')+'</button>'+(i<architecture.length-1?'<span class="arch-arrow">↓</span>':'')).join('')+'</div>','Koncept produkcijske integracije')+panel(title,'<div class="panel-body"><span class="tag '+(status==='Implementirano'?'good':'')+'">'+esc(status)+'</span><p class="smalltext">'+esc(desc)+'</p>'+rows({'Ulaz':input,'Izlaz':output})+'<div class="notice">Detektor ne obrađuje lozinke, ne kontaktira izvore i ne blokira naloge. Generiše nalaz za daljnju analizu.</div></div>')+'</div>'}
function bindArch(){ $$('[data-arch]').forEach(el=>el.onclick=()=>{state.arch=+el.dataset.arch;if(state.page==='demo')demoPage();else architecturePage()})}
function architecturePage(){content.innerHTML=head('Sigurnosna arhitektura','Mjesto našeg offline algoritma unutar hipotetičkog produkcijskog sistema.',btn('Sljedeća komponenta','archNext'))+archHTML();bindArch();bind('archNext',()=>{state.arch=(state.arch+1)%architecture.length;architecturePage()})}
const demoTitles=['Sirovi zapisi','Priprema i klasifikacija','Normalizirani podaci','Vremenski prozori','Bipartitni graf','Jaccardova sličnost','Graf sličnosti','Povezane komponente','K-Core','Konačne grupe','Sigurnosna arhitektura'];
function demoPage(){
  dispose();const a=state.result,d=state.data,i=state.demo,top=head('Vođena demonstracija','Faza '+(i+1)+' od '+demoTitles.length+' · '+demoTitles[i],btn('Učitaj mali demo','demoLoad','secondary'));
  let body='';const controls='<div class="demo-nav">'+btn('‹ Nazad','demoPrev')+btn('▶ Automatski','demoPlay','primary')+btn('Ⅱ Pauza','demoPause')+btn('Dalje ›','demoNext')+btn('Početak','demoReset')+'<label class="field" style="max-width:120px">Brzina<select id="demoSpeed"><option value="22000">4 min</option><option value="16000">3 min</option><option value="35000">6 min</option></select></label><span class="demo-index">'+(i+1)+' / '+demoTitles.length+'</span></div><div class="progress-line"><div style="width:'+100*(i+1)/demoTitles.length+'%"></div></div>';
  if(i===0)body=panel('Sirovi zapisi','<div class="panel-body"><pre class="code" style="max-height:420px">'+esc(d.rows.slice(0,25).map(r=>maskedRaw(r.raw)).join('\n'))+'</pre></div>',d.name);
  if(i===1)body=metrics([['Sirovi redovi',d.stats.raw],['Prihvaćeno',d.stats.accepted],['Servisni',d.stats.service],['Neprepoznati',d.stats.unrecognized]])+panel('Čišćenje','<div class="panel-body"><div class="flow"><button>Sirovi redovi<small>'+d.stats.raw+'</small></button><span class="arrow">→</span><button>Eksplicitni ishodi<small>'+d.stats.accepted+'</small></button><span class="arrow">→</span><button>Neuspjele prijave<small>'+d.stats.failed+'</small></button></div><div class="notice">Prateće PAM, Invalid user i servisne poruke ne računaju se dodatno.</div></div>');
  if(i===2)body=panel('Kanonizirani događaji','<div class="table-scroll"><table><thead><tr><th>Vrijeme</th><th>IP</th><th>Račun</th><th>Status</th><th>Broj</th></tr></thead><tbody>'+d.events.slice(0,30).map(e=>'<tr><td>'+esc(e.timestamp)+'</td><td>'+esc(mask(e.ip_address))+'</td><td>'+esc(mask(e.username))+'</td><td>'+esc(e.login_status)+'</td><td>'+e.event_count+'</td></tr>').join('')+'</tbody></table></div>');
  if(i===3)body=timeline();
  if(i===4)body=graphPanel('demoGraph','Bipartitni graf','IP ↔ račun','tall');
  if(i===5){const e=a.edges[0];body=e?'<div class="cols equal">'+panel('Računi '+mask(e.source),'<div class="panel-body">'+chipList(a.sets[e.source])+'</div>')+panel('Računi '+mask(e.target),'<div class="panel-body">'+chipList(a.sets[e.target])+'</div>')+'</div>'+metrics([['Presjek',e.common],['Unija',e.union],['Jaccard',fmt(e.similarity,3)],['Prag',state.config.threshold]])+'<div class="notice">Ako su oba kriterija zadovoljena, dodaje se grana između IP adresa.</div>':panel('Sličnost','<div class="empty">Nema grane koja zadovoljava trenutni prag.</div>')}
  if(i>=6&&i<=9)body=graphPanel('demoGraph',demoTitles[i],'Klikni čvor ili granu','tall')+(i===9?metrics([['Čvorovi',a.ids.length],['Grane',a.edges.length],['Uklonjeno k-core',a.removed.length],['Grupe',a.groups.length,'algoritamski nalaz','orange']]):'');
  if(i===10)body=archHTML();
  content.innerHTML=top+controls+'<div class="demo-stage">'+body+'</div>';
  if(i===3)bindTimeline();if(i===4){const ns=a.bipartite.nodes.slice(0,100),keep=new Set(ns.map(n=>n.id));graph('demoGraph',{nodes:ns,edges:a.bipartite.edges.filter(e=>keep.has(e.source)&&keep.has(e.target)),layout:'bipartite',widthLabel:ns.length<a.bipartite.nodes.length?'Filtrirani prikaz':''})}
  if(i>=6&&i<=9){const g=graph('demoGraph',{...graphData(a,i===7?'plain':'normal'),groups:i===7?a.components.bfs.map((members,id)=>({id,members})):i===6?[]:a.groups});if(i>=8)g.setState({removed:a.removed,degree:a.coreNumbers});}
  if(i===10)bindArch();
  bind('demoPrev',()=>{state.demo=Math.max(0,i-1);demoPage()});bind('demoNext',()=>{state.demo=Math.min(10,i+1);demoPage()});bind('demoReset',()=>{stop();state.demo=0;demoPage()});
  bind('demoPlay',()=>{clearInterval(demoTimer);const ms=+$('#demoSpeed').value;state.demoPlaying=true;demoTimer=setInterval(()=>{if(state.demo===10){stop();return}state.demo++;demoPage()},ms)});
  bind('demoPause',()=>{clearInterval(demoTimer);demoTimer=null;state.demoPlaying=false});
  bind('demoLoad',async()=>{stop();state.demo=0;state.config={...state.config,method:'indexed',groupMethod:'kcore',threshold:.5,minCommon:2,k:2,minGroup:3,windowSeconds:300};await setData(await api('demo'))});
}
function render(){
  if(!state.result){content.innerHTML='<div class="empty">Učitavam GraphLab…</div>';return}
  dispose();$('#dataset-name').textContent=state.data.name;$('#crumb').textContent=names[state.page];$$('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===state.page));
  switch(state.page){case 'overview':overview();break;case 'data':dataPage();break;case 'generate':generatorPage();break;case 'bipartite':bipartitePage();break;case 'lab':labPage();break;case 'graph':graphPage();break;case 'groups':graphPage(true);break;case 'bench':benchPage();break;case 'architecture':architecturePage();break;case 'demo':demoPage();break}
}
$$('#nav button').forEach(b=>b.onclick=()=>go(b.dataset.page));
$('#mask').onchange=e=>{state.masked=e.target.checked;render()};
$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){toast(e.message)}};
try{await setData(await api('demo'))}catch(e){content.innerHTML='<div class="notice warning">'+esc(e.message)+'</div>'}
