import {mkdirSync,readFileSync,writeFileSync,copyFileSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync,spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {session} from './mcp.mjs';
import {schedule} from './solver.mjs';
import {leastMoves,upgradeOptions} from './planner.mjs';

const rebuild=process.argv.includes('--build');
const tmp=mkdtempSync(resolve(tmpdir(),'six-reels-'));
const empty=resolve(tmp,'empty');
mkdirSync(empty);
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const save=(f,o)=>writeFileSync(f,JSON.stringify(o,null,2)+'\n');
const env={...process.env,GROK_HOME:empty};
const cli='node_modules/@knolo/cli/bin/knolo.mjs', box='node_modules/@knolo/box/bin/knolo-box.mjs';
const run=(...args)=>JSON.parse(execFileSync(process.execPath,args,{env,encoding:'utf8'}));
function checkHit(receipt,query,hit){
 assert.equal(receipt.query,query,'wrong query for this input');
 assert.equal(receipt.hitCount,1);
 assert.equal(receipt.returned[0].objectId,hit.objectId);
 assert.equal(receipt.queryResult.resultRoot,hit.resultRoot);
}

function verifyBundle(path,image,pin,query,hit){
 const verification=run(cli,'receipt','verify',path,'--pack',image);
 const citation=run(cli,'receipt','cite',path,'--pack',image);
 assert.ok(verification.ok && verification.decision==='allow');
 assert.equal(verification.integrity,'record-and-replay');
 const receipt=read(path).receipt;
 assert.equal(verification.receiptId,receipt.receiptId);
 assert.deepEqual(citation.pack,{byteSha256:pin.sha256,stateRoot:pin.stateRoot});
 checkHit(receipt,query,hit);
 return {verification,citation};
}

const reports={};
for(const rev of ['matinee','evening']){
 const local=resolve(tmp,rev), dir=resolve('evidence',rev), image=resolve(dir,'files.v5');
 mkdirSync(dir,{recursive:true}); mkdirSync(local);
 if(rebuild){
  const config=resolve(local,'box.json');
  save(config,{grokHome:empty,output:local,agents:['box'],agentId:'box',sessionId:'six-reels',
   scopes:{files:{roots:[resolve('sources',rev)]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}}});
  run(box,'build','--config',config);
  const shared=resolve(local,'shared');
  const exp=run(box,'export','--config',config,'--out',shared,'--scope','files','--license','Apache-2.0');
  assert.ok(exp.ok && exp.images.length===1 && !exp.overrides.length);
  copyFileSync(resolve(shared,'files.v5'),image);
  const {sha256,stateRoot}=exp.images[0];
  save(resolve(dir,'pin.json'),{sha256,stateRoot});
  copyFileSync(resolve(local,'policy.json'),resolve(dir,'policy.json'));
 }
 const pin=read(resolve(dir,'pin.json'));
 const cfg=resolve(local,'mount.json');
 save(cfg,{agentId:'box',sessionId:'six-reels',auditDir:resolve(local,'audit'),
   mounts:[{id:'files',path:image,...pin,policyPath:resolve(dir,'policy.json'),agents:['box'],principal:'box:reader'}]});
 const data={}, records=[];
 await session(cfg,async rpc=>{
  for(const name of ['titlelist','screenlist','slotrule']){
   const query='REELDESK '+name;
   const result=await rpc('tools/call',{name:'knolo_search',arguments:{imageIds:['files'],query}});
   const {hits}=JSON.parse(result.content[0].text);
   assert.equal(hits.length,1);
   const [hit]=hits;
   assert.equal(hit.match,'all');assert.equal(hit.stateRoot,pin.stateRoot);
   const path=resolve(dir,name+'.json');
   // A new receipt belongs to this MCP session. Keep it out of the pinned snapshot.
   const fresh=resolve(local,name+'.json');
   run(cli,'receipt','export',hit.receiptId,'--config',cfg,'--out',fresh);
   const live=verifyBundle(fresh,image,pin,query,hit);
   assert.equal(live.verification.receiptId,hit.receiptId);
   if(rebuild) copyFileSync(fresh,path);
   const {verification,citation}=verifyBundle(path,image,pin,query,hit);
   if(name==='screenlist'){
    // A valid receipt for a different input on the same pack is still unsuitable.
    const wrong=read(resolve(dir,'titlelist.json')).receipt;
    assert.throws(()=>checkHit(wrong,query,hit),/wrong query for this input/);
    console.log(rev,query,live.verification.decision,live.verification.integrity,live.citation.bundleSha256);
   }
   const exact=readFileSync('sources/'+rev+'/'+name+'.md','utf8').replaceAll('\r\n','\n').trim();
   assert.equal(hit.excerpt.split('\n\n').slice(1).join('\n\n').trim(),exact);
   data[name]=JSON.parse(hit.excerpt.split('\n').find(l=>l.startsWith('{')));
   records.push({name,verification,citation});
  }
 });
 const result=schedule(data);
 reports[rev]={pin,data,result,records};
 console.log(rev,result.count,JSON.stringify(result.witness),result.allocation);
}
const a=reports.matinee,b=reports.evening;
assert.equal(a.result.count,5);assert.equal(b.result.count,6);
assert.deepEqual(a.data.titlelist,b.data.titlelist);assert.deepEqual(a.data.slotrule,b.data.slotrule);
assert.deepEqual({...a.data.screenlist,C:[...a.data.screenlist.C,'HFR']},b.data.screenlist);
assert.ok(a.result.edges.every(e=>e.length>0));
const stale=spawnSync(process.execPath,[cli,'receipt','verify','evidence/matinee/screenlist.json','--pack','evidence/evening/files.v5'],{encoding:'utf8'});
assert.ok(stale.status>0 && /mismatch|pin|root/i.test(stale.stdout+stale.stderr),'cross-revision check must fail on the pin');
const report={...reports,negativeControl:{description:'Matinee screen receipt against the evening image',exit:stale.status,output:(stale.stdout+stale.stderr).trim()}};
if(rebuild) save('evidence/report.json',report);
else assert.deepEqual(report,read('evidence/report.json'),'Published replay differs');
console.log('OK: 6 MCP queries, 6 fresh and 6 pinned bundles verified and cited. Rejected both swapped queries and the stale receipt.');

// Only the C upgrade appears in the second image. Mark every other option as hypothetical.
const baseline=a.result.allocation;
const best=leastMoves(b.data,baseline);
const options=upgradeOptions(a.data);
assert.deepEqual(options.map(o=>[o.room,o.feature,o.moves]),[['F','HFR',1],['E','HFR',2],['D','HFR',3],['C','HFR',4]]);
assert.deepEqual(options.find(o=>o.room==='C').allocation,best.allocation);
console.log('Minimum changes to existing bookings. Unassigned titles cost zero.');
console.log('Title order:',a.result.shows.join(', '));
for(const o of options){
 const label=o.room==='C'?'recorded equipment':'simulation only';
 const changes=baseline.flatMap((r,i)=>r!==null && r!==o.allocation[i]
  ? [a.result.shows[i]+' '+r+'->'+o.allocation[i]] : []);
 console.log(o.room+' + '+o.feature+' ('+label+')',o.allocation.join(' '),'|',o.moves,'|',changes.join(', '));
}
