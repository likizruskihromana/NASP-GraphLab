import test from 'node:test';
import assert from 'node:assert/strict';
import {parseLog,parseCSV,generate,targetSets,windows} from '../backend/data.mjs';
import {jaccard,similarityJoin,adjacency,bfs,dsu,kcore,coreNumbers,greedyPeeling,similarBicliques,pairKey} from '../backend/algorithms.mjs';
import {analyze,benchmark} from '../backend/analysis.mjs';
const keys=edges=>edges.map(e=>pairKey(e.source,e.target)).sort();
const groups=c=>c.map(g=>g.slice().sort().join(',')).sort();
test('explicit failure, PAM excluded, repeated count, accepted',()=>{
  const raw=['Dec 10 06:55:46 LabSZ sshd[1]: Invalid user guest from 192.0.2.1','Dec 10 06:55:46 LabSZ sshd[1]: pam_unix(sshd:auth): authentication failure','Dec 10 06:55:48 LabSZ sshd[1]: Failed password for invalid user guest from 192.0.2.1 port 38926 ssh2','Dec 10 06:55:50 LabSZ sshd[1]: message repeated 5 times: [ Failed password for invalid user guest from 192.0.2.1 port 38926 ssh2]','Dec 10 06:55:51 LabSZ sshd[1]: Accepted publickey for guest from 192.0.2.1 port 12345 ssh2','unknown'].join('\n');
  const p=parseLog(raw,2020,60);assert.equal(p.events.length,3);assert.equal(p.stats.failed,6);assert.equal(p.stats.service,2);assert.equal(p.stats.unrecognized,1);assert.equal(p.events[0].timestamp,'2020-12-10T05:55:48.000Z');
  assert.equal(targetSets(p.events).get('192.0.2.1').size,1);
});
test('CSV validation and half-open windows',()=>{
  const p=parseCSV('timestamp,ip_address,username,login_status,event_count\n2026-12-16T10:00:00Z,192.0.2.1,"a,b",FAILED,2\n2026-12-16T10:05:00Z,192.0.2.2,c,SUCCESS,1');
  assert.equal(p.events.length,2);assert.equal(p.events[0].username,'a,b');assert.equal(windows(p.events,300).length,2);
});
test('Jaccard and empty sets',()=>{assert.equal(jaccard(new Set([1,2]),new Set([2,3])).similarity,1/3);assert.equal(jaccard(new Set(),new Set()).similarity,0);});
test('equivalence across random datasets and thresholds',()=>{
  for(let seed=0;seed<16;seed++){
    const s=targetSets(generate({scenario:'random',ips:30,accounts:25,events:240,seed,popularity:seed/20}).events);
    for(const threshold of [.1,.25,.5,.67,.9,1]) for(const minCommon of [1,2,3]){
      const opt={threshold,minCommon},ref=keys(similarityJoin(s,{...opt,method:'naive'}).edges);
      assert.deepEqual(keys(similarityJoin(s,{...opt,method:'indexed'}).edges),ref);
      assert.deepEqual(keys(similarityJoin(s,{...opt,method:'prefix',positional:true}).edges),ref);
      assert.deepEqual(keys(similarityJoin(s,{...opt,method:'prefix',positional:false}).edges),ref);
    }
  }
});
test('chain expected five edges, BFS and DSU, kcore triangle',()=>{
  const {events,truth}=generate({scenario:'chain'}),a=analyze({events,truth,trace:true});
  assert.equal(a.ids.length,7);assert.equal(a.edges.length,5);assert.equal(a.counts.candidates,7);
  assert.deepEqual(groups(a.components.bfs),groups(a.components.dsu));
  assert.equal(a.groups.length,1);assert.deepEqual(a.groups[0].members,truth[0]);assert.equal(a.metrics.f1,1);assert.equal(a.removed.length,4);
  assert.ok(a.steps.join.length>0);assert.ok(a.steps.kcore.length>0);
});
test('bucket core numbers equal fixed kcore, random graph',()=>{
  for(let seed=0;seed<10;seed++){
    const s=targetSets(generate({scenario:'random',ips:30,accounts:15,events:250,seed}).events),e=similarityJoin(s,{method:'naive',threshold:.2,minCommon:1}).edges,a=adjacency([...s.keys()],e),cn=coreNumbers(a).numbers;
    for(let k=0;k<10;k++){assert.deepEqual([...kcore(a,k).core.keys()].sort(),Object.keys(cn).filter(v=>cn[v]>=k).sort());}
    assert.deepEqual(groups(bfs(a).components),groups(dsu([...s.keys()],e).components));
  }
});
test('empty and fully connected graphs',()=>{
  assert.deepEqual(coreNumbers(new Map()).numbers,{});
  const ids=['a','b','c','d'],edges=ids.flatMap((a,i)=>ids.slice(i+1).map(b=>({source:a,target:b}))),adj=adjacency(ids,edges);
  assert.deepEqual(Object.values(coreNumbers(adj).numbers),[3,3,3,3]);assert.equal(kcore(adj,4).core.size,0);
});
test('greedy peeling real trace and benchmark',()=>{
  const d=generate({scenario:'chain'});const g=greedyPeeling(targetSets(d.events),true);assert.ok(g.best>0);assert.ok(g.steps.length>0);
  const b=benchmark({events:d.events,repeats:2});assert.equal(b.results.length,3);assert.ok(b.results.every(x=>x.equivalent&&x.median>=0));
});
test('similar-biclique exhaustive demonstration',()=>{
  const d=generate({scenario:'chain'}),s=targetSets(d.events),r=similarBicliques(s,.5,2,2,true);
  assert.ok(r.results.length>0);assert.ok(!r.limited);
  for(const g of r.results){assert.ok(g.left.length>=2);assert.ok(g.right.length>=2);assert.ok(g.left.every(ip=>g.right.every(u=>s.get(ip).has(u))));}
  assert.ok(r.steps.length>0);
});
