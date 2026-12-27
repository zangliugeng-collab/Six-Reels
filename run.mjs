import {mkdirSync,readFileSync,writeFileSync,copyFileSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync,spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {session} from './mcp.mjs';
import {schedule} from './solver.mjs';

const rebuild=process.argv.includes('--build');
const tmp=mkdtempSync(resolve(tmpdir(),'six-reels-'));
const empty=resolve(tmp,'empty');
mkdirSync(empty);
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const save=(f,o)=>writeFileSync(f,JSON.stringify(o,null,2)+'\n');
const env={...process.env,GROK_HOME:empty};
const cli='node_modules/@knolo/cli/bin/knolo.mjs', box='node_modules/@knolo/box/bin/knolo-box.mjs';
const run=(...args)=>JSON.parse(execFileSync(process.execPath,args,{env,encoding:'utf8'}));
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
   if(rebuild) run(cli,'receipt','export',hit.receiptId,'--config',cfg,'--out',path);
   const verification=run(cli,'receipt','verify',path,'--pack',image);
   const citation=run(cli,'receipt','cite',path,'--pack',image);
   assert.ok(verification.ok && verification.decision==='allow');
   const receipt=read(path).receipt;
   assert.equal(receipt.query,query);assert.equal(receipt.hitCount,1);
   assert.equal(receipt.returned[0].objectId,hit.objectId);
   assert.equal(receipt.queryResult.resultRoot,hit.resultRoot);
   assert.deepEqual(citation.pack,{byteSha256:pin.sha256,stateRoot:pin.stateRoot});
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
console.log('OK: 6 MCP queries, 6 exports checked, 6 citations and one rejected cross-revision receipt.');

