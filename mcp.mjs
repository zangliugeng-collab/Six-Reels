import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';
export async function session(config,body){
 const child=spawn(process.execPath,['node_modules/@knolo/mcp/bin/knolo-mcp.mjs','--config',resolve(config)],{stdio:['pipe','pipe','inherit']});
 const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
 const send=msg=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n');
 let seq=0;
 async function rpc(method,params){
   const id=++seq; send({id,method,params});
   for(;;){
     const {value,done}=await lines.next();
     if(done)throw Error('MCP closed unexpectedly');
     const reply=JSON.parse(value);
     if(reply.id!==id)continue;
     if(reply.error||reply.result?.isError)throw Error(JSON.stringify(reply));
     return reply.result;
   }
 }
 const timer=setTimeout(()=>child.kill(),30000);
 try{
    await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'six-reels',version:'1.0.0'}});
    send({method:'notifications/initialized'});
    return await body(rpc);
 }finally{clearTimeout(timer);child.stdin.end();child.kill();}
}
