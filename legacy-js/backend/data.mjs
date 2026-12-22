import { isIP } from 'node:net';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export function parseLog(raw, year = 2000, offsetMinutes = 0) {
  const rows = [], events = [];
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);
  if(lines.at(-1)==='') lines.pop();
  for (let i=0;i<lines.length;i++){
    const line=lines[i];
    const m=/^(\w{3})\s+(\d{1,2})\s+(\d\d):(\d\d):(\d\d)\s+\S+\s+sshd\[(\d+)\]:\s*(.*)$/.exec(line);
    let kind='unrecognized', note='Format nije prepoznat', event=null;
    if(m && MONTHS.includes(m[1])){
      const [,month,day,h,min,sec,pid,msg]=m;
      const date = new Date(Date.UTC(year, MONTHS.indexOf(month), +day, +h,+min,+sec)-offsetMinutes*60000);
      let content=msg, count=1, repeated=false;
      const rep=/^message repeated (\d+) times?:\s*\[\s*(.*?)\s*\]$/i.exec(msg);
      if(rep){ count=+rep[1]; content=rep[2]; repeated=true; }
      const fail=/^Failed password for (?:invalid user )?(\S+) from (\S+)\s+port \d+(?:\s+.*)?$/.exec(content);
      const success=/^Accepted (?:password|publickey|keyboard-interactive(?:\/pam)?) for (\S+) from (\S+)\s+port \d+(?:\s+.*)?$/.exec(content);
      const auth=fail||success;
      if(auth && isIP(auth[2]) && count>0 && Number.isSafeInteger(count) && count<=1000000){
        kind=fail?'failed':'success';
        note=repeated?'Zbirni zapis: multiplicitet na vremenu zapisa; pojedinačna vremena nisu poznata.':'Eksplicitni ishod autentifikacije.';
        event={timestamp:date.toISOString(),ip_address:auth[2],username:auth[1],login_status:fail?'FAILED':'SUCCESS',event_count:count,source_line:i+1,process_id:pid,event_type:repeated?'repeated':kind,parse_note:note};
        events.push(event);
      }else if(/^(?:Failed password|Accepted )/.test(content)){
        kind='unrecognized';note='Nepotpun ili nevalidan autentifikacijski zapis.';
      }else{
        kind='service';
        note=/PAM|pam_unix|Invalid user|input_userauth_request/.test(msg)?'Prateća poruka; ne broji se kao dodatna autentifikacija.':'Servisna poruka; nije eksplicitni ishod prijave.';
      }
    }
    rows.push({line:i+1,raw:line,kind,note,event});
  }
  return {rows,events,assumptions:{year,offsetMinutes,source:'Godina i zona dodijeljene konfiguracijom; izvorni log ih ne sadrži.'},stats:stats(rows,events)};
}

function splitCSV(text){
  const records=[]; let row=[],cell='',quote=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quote && text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
    else if(c===','&&!quote){row.push(cell);cell='';}
    else if(c==='\n'&&!quote){row.push(cell.replace(/\r$/,''));records.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(quote) throw Error('CSV sadrži nezatvorenu navodnicu.');
  if(cell||row.length){row.push(cell.replace(/\r$/,''));records.push(row);}
  return records;
}
export function parseCSV(raw){
  const records=splitCSV(raw.replace(/^\uFEFF/,''));
  const header=records.shift()||[];
  const required=['timestamp','ip_address','username','login_status'];
  if(!required.every(k=>header.includes(k))) throw Error('CSV mora imati kolone '+required.join(', '));
  const rows=[], events=[];
  for(const [i,r] of records.entries()){
    const d=Object.fromEntries(header.map((k,j)=>[k,r[j]??'']));
    const count=Number(d.event_count||1), status=d.login_status.toUpperCase();
    const valid=Number.isFinite(Date.parse(d.timestamp))&&isIP(d.ip_address)&&d.username.trim()&&['FAILED','SUCCESS'].includes(status)&&Number.isSafeInteger(count)&&count>0&&count<=1000000;
    let event=null;
    if(valid){event={timestamp:new Date(d.timestamp).toISOString(),ip_address:d.ip_address,username:d.username,login_status:status,event_count:count,source_line:i+2,event_type:'csv'};events.push(event);}
    rows.push({line:i+2,raw:r.join(','),kind:valid?(status==='FAILED'?'failed':'success'):'unrecognized',note:valid?'Normalizirani CSV zapis.':'Nevalidna vrijednost u obaveznoj koloni.',event});
  }
  return {rows,events,stats:stats(rows,events)};
}
export function stats(rows,events){
  return {raw:rows.length,accepted:events.length,service:rows.filter(r=>r.kind==='service').length,unrecognized:rows.filter(r=>r.kind==='unrecognized').length,
    failed:events.filter(e=>e.login_status==='FAILED').reduce((a,e)=>a+e.event_count,0),success:events.filter(e=>e.login_status==='SUCCESS').reduce((a,e)=>a+e.event_count,0),
    ips:new Set(events.map(e=>e.ip_address)).size,accounts:new Set(events.map(e=>e.username)).size};
}
export function windows(events, seconds=300){
  if(!Number.isInteger(seconds)||seconds<1||seconds>604800)throw Error('Vremenski prozor mora biti 1–604800 sekundi.');
  const width=seconds*1000, buckets=new Map();
  for(const e of events){const t=Math.floor(Date.parse(e.timestamp)/width)*width;if(!buckets.has(t))buckets.set(t,[]);buckets.get(t).push(e);}
  return [...buckets].sort((a,b)=>a[0]-b[0]).map(([start,items])=>({start:new Date(start).toISOString(),end:new Date(start+width).toISOString(),count:items.length,failed:items.filter(e=>e.login_status==='FAILED').reduce((a,e)=>a+e.event_count,0),items}));
}
export function targetSets(events){
  const sets=new Map();
  for(const e of events){if(e.login_status!=='FAILED')continue;if(!sets.has(e.ip_address))sets.set(e.ip_address,new Set());sets.get(e.ip_address).add(e.username);}
  return sets;
}
const timestamp='2026-12-16T10:00:00.000Z';
const FIXED={
  chain:{targets:[['u1','u2'],['u1','u2','u5'],['u1','u2','u6'],['u1','u2','u3','u4'],['u3','u4'],['u7'],['u8']],truth:[[0,1,2]]},
  simple:{targets:[['u1','u2','u3'],['u1','u2','u3'],['u1','u2'],['u9']],truth:[[0,1,2]]},
  multiple:{targets:[['u1','u2'],['u1','u2'],['u1','u2'],['u3','u4'],['u3','u4'],['u3','u4'],['u5']],truth:[[0,1,2],[3,4,5]]},
  bridge:{targets:[['u1','u2','u3'],['u1','u2','u3'],['u1','u2','u3','u4'],['u3','u4','u5','u6'],['u4','u5','u6'],['u4','u5','u6']],truth:[[0,1,2],[3,4,5]]},
  popular:{targets:[['popular','a'],['popular','b'],['popular','c'],['popular','d'],['popular','e'],['popular','f'],['popular','g']],truth:[]}
};
function code(i){return '198.18.'+Math.floor(i/254)+'.'+(i%254+1)}
function rand(seed){let a=seed>>>0;return ()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296}}
export function generate(config={}){
  const scenario=config.scenario||'chain', events=[], truth=[];
  const put=(i,u,t,count=1,status='FAILED')=>events.push({timestamp:new Date(Date.parse(timestamp)+t*1000).toISOString(),ip_address:code(i),username:u,login_status:status,event_count:count,source_line:events.length+1,event_type:'synthetic'});
  if(FIXED[scenario]){
    const f=FIXED[scenario];
    f.targets.forEach((us,i)=>us.forEach(u=>put(i,u,events.length%240,scenario==='chain'&&i===6?5:1)));
    truth.push(...f.truth.map(g=>g.map(code)));
    put(f.targets.length-1,'u8',150,1,'SUCCESS');
  }else{
    const n=Math.min(3000,Math.max(1,Math.floor(config.ips||80))),u=Math.min(10000,Math.max(2,Math.floor(config.accounts||60)));
    const size=Math.max(2,Math.floor(config.groupSize||5)), groups=Math.min(Math.floor(n/size),Math.max(0,Math.floor(config.groups??3)));
    const count=Math.min(50000,Math.max(n,Math.floor(config.events||1000))),duration=Math.min(86400,Math.max(1,Math.floor(config.duration||240)));
    const overlap=Math.min(1,Math.max(0,Number(config.overlap??0.8))),pop=Math.min(1,Math.max(0,Number(config.popularity??0.1))),background=Math.min(1,Math.max(0,Number(config.background??0.3)));
    const rng=rand(Number(config.seed??42));
    for(let g=0;g<groups;g++)truth.push(Array.from({length:size},(_,j)=>code(g*size+j)));
    for(let k=0;k<count;k++){
      const i=k<n?k:Math.floor(rng()*n),g=Math.floor(i/size);
      const shared=g<groups&&rng()<overlap&&rng()>=background;
      const account=shared?'u'+((g*5+Math.floor(rng()*5))%u):'u'+(rng()<pop?0:Math.floor(rng()*u));
      put(i,account,Math.floor(rng()*duration),1,rng()<0.04?'SUCCESS':'FAILED');
    }
  }
  const rows=events.map((e,i)=>({line:i+1,raw:[e.timestamp,e.ip_address,e.username,e.login_status,e.event_count].join(','),kind:e.login_status==='FAILED'?'failed':'success',note:'Sintetički događaj; ground truth je odvojen.',event:e}));
  return {name:'Sintetički · '+scenario,rows,events,truth,stats:stats(rows,events),scenario};
}
