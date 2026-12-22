import {performance} from 'node:perf_hooks';
import {targetSets,windows,generate} from './data.mjs';
import {similarityJoin,adjacency,bfs,dsu,kcore,coreNumbers,baseline,greedyPeeling,similarBicliques,groupMetrics,pairKey} from './algorithms.mjs';

export function analyze({events,truth=null,windowSeconds=300,windowStart,method='indexed',groupMethod='kcore',threshold=.5,minCommon=2,k=2,minGroup=3,limit=5,trace=false,positional=true,weighted=false}){
  if(!Array.isArray(events)||events.length>50000)throw Error('Maksimalno 50.000 normaliziranih zapisa po analizi.');
  if(!Number.isInteger(k)||k<0||k>3000||!Number.isInteger(minGroup)||minGroup<1)throw Error('Neispravan k ili veličina grupe.');
  const buckets=windows(events,windowSeconds),active=buckets.find(b=>b.start===windowStart)||buckets.reduce((a,b)=>!a||b.failed>a.failed?b:a,null);
  const items=active?.items||[],sets=targetSets(items),ids=[...sets.keys()].sort();
  if(ids.length>3000||ids.length*(ids.length-1)/2>4500000)throw Error('Previše IP adresa u jednom prozoru. Smanjite prozor.');
  const tracing=trace&&ids.length<=40,join=similarityJoin(sets,{method,threshold,minCommon,positional,trace:tracing}),adj=adjacency(ids,join.edges);
  const bt=bfs(adj,tracing),ds=dsu(ids,join.edges,tracing),ct=coreNumbers(adj,tracing),fixed=kcore(adj,k,tracing);
  const coreComps=bfs(fixed.core,false).components;
  const components=groupMethod==='kcore'?coreComps:groupMethod==='dsu'?ds.components:bt.components;
  const groups=components.filter(g=>g.length>=minGroup).map((members,i)=>{
    const memberSet=new Set(members),edges=join.edges.filter(e=>memberSet.has(e.source)&&memberSet.has(e.target));
    const shared=members.length?[...sets.get(members[0])].filter(u=>members.every(v=>sets.get(v).has(u))):[];
    return {id:i+1,members,edges:edges.length,density:members.length>1?2*edges.length/(members.length*(members.length-1)):0,shared,coreNumbers:Object.fromEntries(members.map(v=>[v,ct.numbers[v]]))};
  });
  const accounts=[...new Set([...sets.values()].flatMap(s=>[...s]))].sort();
  const bipartite={nodes:[...ids.map(id=>({id:'ip:'+id,label:id,type:'ip'})),...accounts.map(id=>({id:'user:'+id,label:id,type:'user'}))],edges:[...sets].flatMap(([p,us])=>[...us].map(u=>({source:'ip:'+p,target:'user:'+u})))};
  const result={windows:buckets.map(({items,...b})=>b),activeWindow:active?{start:active.start,end:active.end}:null,ids,accounts,sets:Object.fromEntries([...sets].map(([id,s])=>[id,[...s].sort()])),bipartite,edges:join.edges,counts:join.counts,runtime:join.ms,coreNumbers:ct.numbers,removed:fixed.removed,groups,
    metrics:groupMetrics(groups.map(g=>g.members),truth,ids),baseline:baseline(items,limit,tracing),components:{bfs:bt.components,dsu:ds.components,kcore:coreComps},traceEnabled:tracing,traceCapped:join.capped,steps:tracing?{join:join.steps,bfs:bt.steps,dsu:ds.steps,kcore:fixed.steps,core:ct.steps}:{}};
  if(tracing){result.peeling=greedyPeeling(sets,true,weighted);result.bicliques=similarBicliques(sets,threshold,2,2,true);}
  return result;
}
export function benchmark({events,truth=null,windowSeconds=300,windowStart,threshold=.5,minCommon=2,repeats=3,seed=42,scale=false,popularity=false,methods=['naive','indexed','prefix']}){
  repeats=Math.max(1,Math.min(5,Math.floor(repeats)));
  const buckets=windows(events,windowSeconds),active=buckets.find(b=>b.start===windowStart)||buckets.reduce((a,b)=>!a||b.failed>a.failed?b:a,null);
  const original=targetSets(active?.items||[]);
  const cases=popularity?[.05,.3,.6,.9].map(p=>({name:'Popularnost '+p,sets:targetSets(generate({scenario:'random',ips:250,accounts:250,events:1750,groups:3,groupSize:5,seed,popularity:p}).events)})):scale?[50,150,400,800].map(n=>({name:n+' IP',sets:targetSets(generate({scenario:'random',ips:n,accounts:Math.max(100,n),events:n*7,groups:3,groupSize:5,seed}).events)})):[{name:'Odabrani prozor',sets:original}];
  const results=[];
  for(const c of cases){
    if(c.sets.size>1500)throw Error('Benchmark je ograničen na 1.500 aktivnih IP adresa radi zaštite lokalnog računara.');
    const ref=similarityJoin(c.sets,{method:'naive',threshold,minCommon}).edges.map(e=>pairKey(e.source,e.target)).join('|');
    for(const method of methods){
      similarityJoin(c.sets,{method,threshold,minCommon});
      const durations=[];let result,mem=0;
      for(let r=0;r<repeats;r++){
        const before=process.memoryUsage().heapUsed,start=performance.now();
        result=similarityJoin(c.sets,{method,threshold,minCommon});
        durations.push(performance.now()-start);mem=Math.max(mem,process.memoryUsage().heapUsed-before);
      }
      const s=durations.slice().sort((a,b)=>a-b),median=s.length%2?s[s.length>>1]:(s[s.length/2-1]+s[s.length/2])/2;
      const equivalent=result.edges.map(e=>pairKey(e.source,e.target)).join('|')===ref;
      results.push({case:c.name,ips:c.sets.size,method,median,samples:durations,heapDelta:mem,edges:result.edges.length,...result.counts,equivalent});
    }
  }
  for(const r of results){const base=results.find(b=>b.case===r.case&&b.method==='naive');r.speedup=base&&r.median?base.median/r.median:null;}
  let quality=null;
  if(Array.isArray(truth)&&original.size<=1000){
    const ids=[...original.keys()];
    const score=(tau,k)=>{const j=similarityJoin(original,{method:'indexed',threshold:tau,minCommon}),core=kcore(adjacency(ids,j.edges),k).core,groups=bfs(core).components.filter(g=>g.length>=3);return groupMetrics(groups,truth,ids)};
    quality={thresholds:[.2,.4,.5,.6,.8,1].map(tau=>({tau,...score(tau,2)})),cores:[0,1,2,3,4].map(k=>({k,...score(threshold,k)}))};
  }
  return {results,repeats,quality,memoryNote:'Promjena heap memorije na kraju poziva; nije mjerenje vršne memorije. GC može uticati na vrijednost.',seed};
}
