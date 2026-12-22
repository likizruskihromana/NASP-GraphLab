import { performance } from 'node:perf_hooks';

export const pairKey=(a,b)=>JSON.stringify(a<b?[a,b]:[b,a]);
export const unpack=JSON.parse;
export function makeTrace(enabled=true, limit=1500){
  const steps=[];
  return {steps,emit(operation,activeNodes=[],variables={},explanation='',activeEdges=[],removedNodes=[]){
    if(enabled&&steps.length<limit)steps.push({step:steps.length+1,operation,activeNodes,variables,explanation,activeEdges,removedNodes});
  }, get canEmit(){return enabled&&steps.length<limit}, get capped(){return steps.length>=limit}};
}
// Threshold represented exactly as an integer percentage (UI/API limits to 2 decimal places).
function edgeOK(common,a,b,threshold,minCommon){
  return common>=minCommon&&common*100>=Math.round(threshold*100)*(a+b-common);
}
export function jaccard(a,b){
  let common=0;const [x,y]=a.size<b.size?[a,b]:[b,a];
  for(const v of x)if(y.has(v))common++;
  const union=a.size+b.size-common;
  return {common,union,similarity:union?common/union:0};
}
const edge=(a,b,c,sa,sb)=>({source:a,target:b,common:c,union:sa+sb-c,similarity:c/(sa+sb-c)});

export function similarityJoin(sets,{method='naive',threshold=0.5,minCommon=2,positional=true,trace=false}={}){
  if(!['naive','indexed','prefix'].includes(method))throw Error('Nepoznata metoda.');
  if(!(threshold>0&&threshold<=1)||!Number.isInteger(minCommon)||minCommon<1)throw Error('Neispravan prag.');
  const ids=[...sets.keys()].sort(), edges=[], t=makeTrace(trace), counts={possible:ids.length*(ids.length-1)/2,candidates:0,verifications:0,postingUpdates:0,lengthRejected:0,positionRejected:0};
  const start=performance.now();
  const check=(a,b,c,alreadyKnown=false)=>{
    counts.verifications+=alreadyKnown?0:1;
    const x=sets.get(a),y=sets.get(b),u=x.size+y.size-c;
    const e=edge(a,b,c,x.size,y.size), ok=edgeOK(c,x.size,y.size,threshold,minCommon);
    if(t.canEmit)t.emit('VERIFY_CANDIDATE',[a,b],{a:[...x],b:[...y],common:c,union:u,similarity:u?c/u:0,threshold,minCommon,accepted:ok},ok?'Par zadovoljava oba kriterija.':'Par ne zadovoljava kriterij sličnosti ili minimalni presjek.');
    if(ok){edges.push(e);if(t.canEmit)t.emit('ADD_EDGE',[a,b],e,'Dodana je grana u graf sličnosti.',[pairKey(a,b)]);}
  };
  if(method==='naive'){
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
      const a=ids[i],b=ids[j];counts.candidates++;
      const c=jaccard(sets.get(a),sets.get(b)).common;
      check(a,b,c);
    }
  }else if(method==='indexed'){
    const index=new Map(), overlap=new Map();
    for(const a of ids)for(const u of sets.get(a)){if(!index.has(u))index.set(u,[]);index.get(u).push(a);}
    for(const [user,ips] of index){
      if(t.canEmit)t.emit('POSTING_LIST',ips,{user,ips},'Obrađuje se lista IP adresa za jedan račun.');
      for(let i=0;i<ips.length;i++)for(let j=i+1;j<ips.length;j++){
        const a=ips[i],b=ips[j],key=pairKey(a,b),c=(overlap.get(key)||0)+1;
        overlap.set(key,c);counts.postingUpdates++;
        if(t.canEmit)t.emit('UPDATE_COUNTER',[a,b],{user,pair:[a,b],common:c},'Zajednički račun povećava presjek para.');
      }
    }
    counts.candidates=overlap.size;
    for(const [key,c] of overlap){const [a,b]=unpack(key);check(a,b,c,true);}
  }else{
    const df=new Map(),ord=new Map(),post=new Map();
    for(const set of sets.values())for(const u of set)df.set(u,(df.get(u)||0)+1);
    [...df.keys()].sort((a,b)=>df.get(a)-df.get(b)||a.localeCompare(b)).forEach((v,i)=>ord.set(v,i));
    const sorted=new Map(ids.map(id=>[id,[...sets.get(id)].sort((a,b)=>ord.get(a)-ord.get(b))]));
    const prefixLength=n=>n-Math.ceil(Math.round(threshold*100)*n/100)+1;
    for(const a of ids){
      const x=sorted.get(a),prefix=x.slice(0,prefixLength(x.length)),candidates=new Set();
      if(t.canEmit)t.emit('PREFIX',[a],{set:x,prefix,frequency:Object.fromEntries(prefix.map(u=>[u,df.get(u)]))},'Rjeđi računi su na početku zajedničkog poretka.');
      for(const u of prefix)for(const b of (post.get(u)||[])){counts.postingUpdates++;candidates.add(b);}
      counts.candidates+=candidates.size;
      for(const b of candidates){
        const y=sorted.get(b);
        if(Math.min(x.length,y.length)*100<Math.round(threshold*100)*Math.max(x.length,y.length)){
          counts.lengthRejected++;if(t.canEmit)t.emit('LENGTH_REJECT',[a,b],{a:x.length,b:y.length,threshold},'Omjer veličina skupova ne može dosegnuti prag.');continue;
        }
        let c=0,ia=0,ib=0, rejected=false;
        const p=Math.round(threshold*100),required=Math.max(minCommon,Math.ceil(p*(x.length+y.length)/(100+p)));
        if(positional){
          while(ia<x.length&&ib<y.length){
            if(c+Math.min(x.length-ia,y.length-ib)<required){rejected=true;break;}
            const d=ord.get(x[ia])-ord.get(y[ib]);if(!d){c++;ia++;ib++;}else if(d<0)ia++;else ib++;
          }
          if(rejected||c<required){counts.positionRejected++;counts.verifications++;if(t.canEmit)t.emit('POSITION_REJECT',[a,b],{common:c,required,remainingA:x.length-ia,remainingB:y.length-ib,maxPossible:c+Math.min(x.length-ia,y.length-ib)},'Maksimalni mogući presjek je premalen.');continue;}
        }else c=jaccard(sets.get(a),sets.get(b)).common;
        check(a<b?a:b,a<b?b:a,c);
      }
      for(const u of prefix){if(!post.has(u))post.set(u,[]);post.get(u).push(a);}
    }
  }
  edges.sort((a,b)=>pairKey(a.source,a.target).localeCompare(pairKey(b.source,b.target)));
  return {edges,counts,ms:performance.now()-start,steps:t.steps,capped:t.capped};
}
export function adjacency(ids,edges){
  const adj=new Map(ids.map(id=>[id,new Set()]));
  for(const e of edges){adj.get(e.source)?.add(e.target);adj.get(e.target)?.add(e.source);}
  return adj;
}
export function bfs(adj,trace=false){
  const t=makeTrace(trace),seen=new Set(),components=[];
  for(const id of adj.keys()){
    if(seen.has(id))continue;
    const q=[id],comp=[];seen.add(id);
    for(let i=0;i<q.length;i++){
      const v=q[i];comp.push(v);
      for(const w of adj.get(v)||[])if(!seen.has(w)){seen.add(w);q.push(w);}
      if(t.canEmit)t.emit('VISIT_NODE',[v],{queue:q.slice(i+1),visited:[...seen],component:comp.slice()},'BFS posjećuje čvor i u red dodaje neposjećene susjede.');
    }
    components.push(comp.sort());if(t.canEmit)t.emit('COMPONENT',comp,{component:comp},'Povezana komponenta je završena.');
  }
  return {components,steps:t.steps};
}
export function dsu(ids,edges,trace=false){
  const t=makeTrace(trace),parent=new Map(ids.map(v=>[v,v])),size=new Map(ids.map(v=>[v,1]));
  const find=v=>{let p=v;while(parent.get(p)!==p)p=parent.get(p);while(parent.get(v)!==v){const next=parent.get(v);parent.set(v,p);v=next;}return p;};
  for(const {source:a,target:b} of edges){
    let x=find(a),y=find(b);
    if(x!==y){if(size.get(x)<size.get(y))[x,y]=[y,x];parent.set(y,x);size.set(x,size.get(x)+size.get(y));}
    if(t.canEmit)t.emit('UNION',[a,b],{pair:[a,b],parent:Object.fromEntries(parent),root:find(a)},'Spajanje skupova po veličini, uz kompresiju putanje.');
  }
  const groups=new Map();
  for(const id of ids){const r=find(id);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(id);}
  return {components:[...groups.values()].map(g=>g.sort()),steps:t.steps};
}
export function kcore(adj,k,trace=false){
  const t=makeTrace(trace),degree=new Map([...adj].map(([id,a])=>[id,a.size])),queue=[],removed=new Set();
  for(const [v,d] of degree)if(d<k)queue.push(v);
  for(let i=0;i<queue.length;i++){
    const v=queue[i];if(removed.has(v))continue;removed.add(v);
    for(const u of adj.get(v)){if(!removed.has(u)){const d=degree.get(u)-1;degree.set(u,d);if(d===k-1)queue.push(u);}}
    if(t.canEmit)t.emit('REMOVE_NODE',[v],{k,degree:Object.fromEntries(degree),queue:queue.slice(i+1),remaining:adj.size-removed.size},'Stepen je manji od k; uklanjamo čvor i ažuriramo susjede.',[],[...removed]);
  }
  const core=new Map([...adj].filter(([v])=>!removed.has(v)).map(([v,ns])=>[v,new Set([...ns].filter(n=>!removed.has(n)))]));
  return {core,removed:[...removed],steps:t.steps};
}
export function coreNumbers(adj,trace=false){
  const t=makeTrace(trace),ids=[...adj.keys()],n=ids.length;
  if(!n)return {numbers:{},steps:[]};
  const degree=new Map(ids.map(v=>[v,adj.get(v).size])),max=Math.max(...degree.values()),bin=Array(max+1).fill(0),vert=Array(n),pos=new Map();
  for(const d of degree.values())bin[d]++;
  let start=0;
  for(let d=0;d<=max;d++){const num=bin[d];bin[d]=start;start+=num;}
  for(const v of ids){const d=degree.get(v),p=bin[d];pos.set(v,p);vert[p]=v;bin[d]++;}
  for(let d=max;d>=1;d--)bin[d]=bin[d-1];bin[0]=0;
  for(let i=0;i<n;i++){
    const v=vert[i];
    for(const u of adj.get(v)){
      if(degree.get(u)>degree.get(v)){
        const du=degree.get(u),pu=pos.get(u),pw=bin[du],w=vert[pw];
        if(u!==w){vert[pu]=w;vert[pw]=u;pos.set(u,pw);pos.set(w,pu);}
        bin[du]++;degree.set(u,du-1);
      }
    }
    if(t.canEmit)t.emit('CORE_NUMBER',[v],{vertex:v,core:degree.get(v),degree:Object.fromEntries(degree),order:vert.slice(),bucketStart:bin.slice()},'Obrada najmanjeg stepena; susjedi se premještaju u bucket prethodnog stepena.');
  }
  return {numbers:Object.fromEntries(degree),steps:t.steps};
}
export function baseline(events,limit=5,trace=false){
  const counts=new Map(),t=makeTrace(trace);
  for(const e of events){if(e.login_status!=='FAILED')continue;const c=(counts.get(e.ip_address)||0)+e.event_count;counts.set(e.ip_address,c);if(t.canEmit)t.emit('COUNT',[e.ip_address],{ip:e.ip_address,count:c,limit},'Povećanje broja neuspješnih događaja.');}
  return {counts:Object.fromEntries(counts),flagged:[...counts].filter(([,n])=>n>=limit).map(([id])=>id),steps:t.steps};
}
export function greedyPeeling(sets,trace=false,weighted=false){
  const t=makeTrace(trace),adj=new Map(),degree=new Map(),remaining=new Set(),freq=new Map(),all=[];
  for(const [ip,us] of sets){adj.set('ip:'+ip,new Map());for(const u of us)freq.set(u,(freq.get(u)||0)+1);}
  let total=0;
  for(const [ip,us] of sets)for(const u of us){const a='ip:'+ip,b='user:'+u,w=weighted?1/Math.log(freq.get(u)+5):1;if(!adj.has(b))adj.set(b,new Map());adj.get(a).set(b,w);adj.get(b).set(a,w);total+=w;all.push({source:a,target:b,weight:w});}
  for(const [id,ns] of adj){remaining.add(id);degree.set(id,[...ns.values()].reduce((a,b)=>a+b,0));}
  const heap=[];const push=e=>{let i=heap.length;heap.push(e);while(i){const p=(i-1)>>1;if(heap[p][0]<=e[0])break;heap[i]=heap[p];i=p;heap[i]=e;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let i=0;heap[0]=last;while(2*i+1<heap.length){let j=2*i+1;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[i][0]<=heap[j][0])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j;}}return top;};
  for(const [v,d] of degree)push([d,v]);
  let best=remaining.size?total/remaining.size:0,bestSet=[...remaining],scores=[best];
  while(remaining.size){
    let e;do{e=pop();}while(e&&(!remaining.has(e[1])||Math.abs(e[0]-degree.get(e[1]))>1e-8));
    if(!e)break;const [d,v]=e;remaining.delete(v);total-=d;
    for(const [u,w] of adj.get(v))if(remaining.has(u)){degree.set(u,degree.get(u)-w);push([degree.get(u),u]);}
    const score=remaining.size?Math.max(0,total/remaining.size):0;scores.push(score);
    if(score>best+1e-9){best=score;bestSet=[...remaining];}
    if(t.canEmit)t.emit('PEEL',[v],{removed:v,score,best,remaining:remaining.size},'Greedy peeling uklanja čvor najmanjeg težinskog doprinosa.',[],[...adj.keys()].filter(x=>!remaining.has(x)));
  }
  return {best,bestSet,scores,vertices:[...adj.keys()],edges:all,steps:t.steps};
}
// Deliberately small exhaustive illustration, not the published MSBE algorithm.
export function similarBicliques(sets,threshold=.5,minLeft=2,minRight=2,trace=false){
  const ids=[...sets.keys()].sort(), t=makeTrace(trace,300),candidates=[];
  if(ids.length>12)return {limited:true,results:[],steps:[],examined:0};
  let examined=0;
  for(let mask=1;mask<(1<<ids.length);mask++){
    const left=ids.filter((_,i)=>mask&(1<<i));if(left.length<minLeft)continue;
    examined++;
    const right=[...sets.get(left[0])].filter(u=>left.every(v=>sets.get(v).has(u))).sort();
    if(right.length<minRight)continue;
    let valid=true;
    for(let i=0;i<left.length&&valid;i++)for(let j=i+1;j<left.length;j++){
      const a=sets.get(left[i]),b=sets.get(left[j]),c=jaccard(a,b).common;
      if(!edgeOK(c,a.size,b.size,threshold,1)){valid=false;break;}
    }
    if(!valid)continue;
    candidates.push({left,right});
    if(t.canEmit)t.emit('SIMILAR_BICLIQUE',left.map(v=>'ip:'+v).concat(right.map(u=>'user:'+u)),{left,right,edges:left.length*right.length,threshold},'Potpuna bipartitna struktura; svaki par lijevih čvorova zadovoljava Jaccardov prag.');
  }
  const results=candidates.filter(a=>!candidates.some(b=>b.left.length>a.left.length&&a.left.every(v=>b.left.includes(v))&&a.right.every(u=>b.right.includes(u))));
  return {limited:false,results,steps:t.steps,examined};
}

export function groupMetrics(groups,truth,ids){
  if(!Array.isArray(truth))return null;
  const active=new Set(ids),actual=new Set(truth.flat().filter(v=>active.has(v))),pred=new Set(groups.flat()),tp=[...pred].filter(v=>actual.has(v)).length,fp=pred.size-tp,fn=actual.size-tp,tn=active.size-tp-fp-fn;
  const precision=tp+fp?tp/(tp+fp):null,recall=tp+fn?tp/(tp+fn):null;
  const f1=precision===null||recall===null?null:precision+recall?2*precision*recall/(precision+recall):0;
  const pairs=[];groups.forEach((g,i)=>truth.forEach((h,j)=>{const a=new Set(g),b=new Set(h.filter(v=>active.has(v)));pairs.push({i,j,similarity:jaccard(a,b).similarity});}));
  const usedG=new Set(),usedT=new Set(),matches=[];pairs.sort((a,b)=>b.similarity-a.similarity);
  for(const p of pairs)if(p.similarity>0&&!usedG.has(p.i)&&!usedT.has(p.j)){matches.push(p);usedG.add(p.i);usedT.add(p.j);}
  return {tp,fp,fn,tn,precision,recall,f1,fpr:fp+tn?fp/(fp+tn):null,matches,matchingMethod:'Greedy jednoznačno uparivanje po Jaccardu'};
}
