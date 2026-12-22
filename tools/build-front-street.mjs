// Spec 0113: the carriageways of Front St (west of Simcoe St to Church St) that the cars follow, and Yonge St from Queen St down to it, joined again from the
// sector files, which clip each OSM way at their borders. Source: OpenStreetMap (ODbL), through tools/import_toronto_city.py.
//   node tools/build-front-street.mjs   → src/front-street-osm.json
import {readFile,readdir,writeFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url),dir=new URL('public/data/toronto-context/',root);
const NAMES=['Front Street West','Front Street East'],WEST=6149,EAST=7348;
// Front St E is one-way eastbound past Yonge St, so the westbound cars come down Yonge.
const onFront=r=>NAMES.includes(r.name)&&r.points.every(([x])=>x>=WEST&&x<=EAST);
const onYonge=r=>r.name==='Yonge Street'&&r.points.every(([x,z])=>x>=6900&&x<=7093&&z>=0&&z<=610.3);
const key=p=>p.join(','),ways=new Map();
for(const file of (await readdir(dir)).sort()){
  const {roads=[]}=JSON.parse(await readFile(new URL(file,dir)));
  for(const r of roads)if(onFront(r)||onYonge(r)){
    if(!ways.has(r.osmId))ways.set(r.osmId,{osmId:r.osmId,...(onYonge(r)?{street:'yonge'}:{}),oneway:r.oneway==='yes',lanes:Number(r.lanes)||1,pieces:[]});
    ways.get(r.osmId).pieces.push(r.points);
  }
}
const drives=[];
for(const {pieces,...way} of ways.values()){
  let points=pieces.shift();
  while(pieces.length){
    const i=pieces.findIndex(p=>key(p[0])===key(points.at(-1))||key(p.at(-1))===key(points[0]));
    if(i<0){drives.push({...way,points});points=pieces.shift();continue;}
    const [p]=pieces.splice(i,1);points=key(p[0])===key(points.at(-1))?[...points,...p.slice(1)]:[...p,...points.slice(1)];
  }
  drives.push({...way,points});
}
drives.sort((a,b)=>a.points[0][0]-b.points[0][0]||a.osmId-b.osmId);
await writeFile(new URL('src/front-street-osm.json',root),JSON.stringify({source:'OpenStreetMap contributors (ODbL)',drives})+'\n');
console.log(drives.length,'ways');
