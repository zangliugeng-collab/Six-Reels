// Exact small-block assignment. Runs without Node APIs in the browser too.
export function schedule({titlelist,screenlist,slotrule}) {
  if(!slotrule || slotrule.capacity!==1 || slotrule.mode!=='all' || slotrule.unknown!=='deny' || !slotrule.slot)
    throw Error('Unsupported show policy');
  for(const table of [titlelist,screenlist]) if(!table || typeof table!=='object' || Array.isArray(table)) throw TypeError('Expected a mapping');
  const shows=Object.keys(titlelist), rooms=Object.keys(screenlist);
  if(!shows.length || shows.length>12 || !rooms.length || rooms.length>12)
    throw RangeError('Use one to twelve titles and rooms');
  for(const row of [...Object.values(titlelist),...Object.values(screenlist)]) {
    if(!Array.isArray(row)||row.some(v=>typeof v!=='string'||!v)) throw Error('Invalid feature row');
  }
  const edges=shows.map(t=>rooms.filter(r=>titlelist[t].every(f=>screenlist[r].includes(f))));
  // Reassign earlier selections if they block a new film.
  const used=new Map();
  function augment(i,seen) {
    for(const r of edges[i]){
      if(seen.has(r)) continue;
      seen.add(r);
      if(!used.has(r)||augment(used.get(r),seen)){
        used.set(r,i); return true;
      }
    }
    return false;
  }
  shows.forEach((_,i)=>augment(i,new Set()));
  const allocation=shows.map((_,i)=>rooms.find(r=>used.get(r)===i)??null);
  // An independent upper bound. Among equally tight bounds, show the smallest witness.
  let witness=null;
  for(let mask=1;mask<(1<<shows.length);mask++){
    const titles=[], reach=new Set();
    shows.forEach((t,i)=>{
      if(mask&(1<<i)){ titles.push(t); for(const r of edges[i]) reach.add(r); }
    });
    const short=titles.length-reach.size;
    if(short>0 && (!witness||short>witness.short||(short===witness.short&&titles.length<witness.titles.length)))
      witness={titles,rooms:[...reach],short};
  }
  const upper=shows.length-(witness?.short??0);
  if(used.size!==upper) throw Error('Matching and certificate disagree');
  return {shows,rooms,edges,allocation,count:used.size,witness,upper};
}
