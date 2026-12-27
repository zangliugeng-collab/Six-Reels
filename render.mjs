import {readFileSync as read,writeFileSync} from 'node:fs';
const template=read('desk.template','utf8');
const code=read('solver.mjs','utf8').replace('export function schedule','function schedule');
const report=JSON.parse(read('evidence/report.json','utf8'));
for(const rev of ['matinee','evening']){
 const d=report[rev].data;
 if(Object.keys(d.titlelist).join(',')!=='Tide,Quarry,Kites,Orbit,Cinder,Fable'||Object.keys(d.screenlist).join(',')!=='A,B,C,D,E,F')throw Error('This visualization uses the supplied festival fixture');
 if(!Object.values(d.titlelist).concat(Object.values(d.screenlist)).flat().every(code=>/^[A-Z]+$/.test(code))) throw Error('Invalid feature');
}
writeFileSync('desk.html',template.replace('/*SOLVER*/',()=>code).replace('/*REPORT*/',()=>JSON.stringify(report).replaceAll('<','\\u003c')));
