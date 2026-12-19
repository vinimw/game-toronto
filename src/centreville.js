// Spec 0075 (V9): Centreville, the central gardens and Centre Island Beach, as a plan (pure, no rendering).
// Geometry comes from the OSM data of the island (data.island: rides, gardens, beaches, fences, places, bridges);
// what OSM does not map (a ride's height, its colours, the flowers, the umbrellas) is ESTIMATED and seeded, so the
// park is the same on every visit. The builders (centreville-build.js) draw this plan; the registry uses `places`.
import {pointInPolygon} from './geo.js';

const mulberry=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const open=ring=>ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring;
const bounds=pts=>pts.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
export const inBox=(box,[x,z])=>x>=box[0]&&x<=box[2]&&z>=box[1]&&z<=box[3];

// OSM `attraction=*` (and a few leisure values) → the silhouette each one is drawn with.
export const RIDE_TYPES=Object.freeze({
  big_wheel:'wheel',carousel:'carousel',train:'train',log_flume:'flume',roller_coaster:'coaster',teacup:'teacups',scrambler:'scrambler',
  jet:'jets',water_ride:'boats',drop_tower:'tower',car_ride:'cars',bumper_car:'bumper',maze:'maze',miniature_golf:'golf',playground:'playground',
  fountain:'splash',zoo:'farm'});
// Which of them stand on their own as a landmark on the map (the minimap marker list).
export const LANDMARK_KINDS=Object.freeze(['big_wheel','carousel','roller_coaster','log_flume','train','maze','zoo']);

// A ride's centre, size and heading (the long side of its outline).
function describe(r){
  const pts=open(r.points),[x0,z0,x1,z1]=bounds(pts),centre=[(x0+x1)/2,(z0+z1)/2];
  let best=0,yaw=0;
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(l>best){best=l;yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);}
  }
  return {centre,size:[x1-x0,z1-z0],yaw,radius:Math.max(1.2,Math.min(x1-x0,z1-z0)/2),box:[x0,z0,x1,z1]};
}

export function planCentreville(island){
  if(!island?.rides&&!island?.beaches)return null;
  const box=island.box,random=mulberry(75);
  const rides=(island.rides??[]).filter(r=>r.points?.length>1&&inBox(box,describe(r).centre)&&RIDE_TYPES[r.kind])
    .map(r=>({id:'ride:'+r.osmId,osmId:r.osmId,name:r.name,kind:r.kind,type:RIDE_TYPES[r.kind],closed:r.closed,points:r.points,...describe(r)}));
  const gardens=(island.gardens??[]).filter(g=>g.points?.length>3&&inBox(box,describe(g).centre))
    .map(g=>({id:'garden:'+g.osmId,name:g.name,points:g.points,...describe(g)}));
  for(const g of gardens){
    // Flowers on a jittered grid inside the bed, one of a few colours per bed.
    const ring=open(g.points),palette=[0xd9546e,0xf0c53b,0x8a67c4,0xe58a3a,0xf2eee4,0xc4637f][Math.floor(random()*6)],second=[0xf0c53b,0xf2eee4,0xd9546e][Math.floor(random()*3)];
    g.flowers=[];
    for(let x=g.box[0]+.6;x<g.box[2];x+=.95)for(let z=g.box[1]+.6;z<g.box[3];z+=.95){
      const p=[x+random()*.6-.3,z+random()*.6-.3];
      if(pointInPolygon(p,ring))g.flowers.push({x:p[0],z:p[1],colour:random()<.7?palette:second,height:.25+random()*.2});
    }
  }
  const beaches=(island.beaches??[]).filter(b=>b.points?.length>3&&inBox(box,describe(b).centre)).map(b=>({id:'beach:'+b.osmId,name:b.name,points:b.points,...describe(b)}));
  const fences=(island.fences??[]).filter(f=>f.points?.length>1&&f.points.some(p=>inBox(box,p))).map(f=>({id:'fence:'+f.osmId,kind:f.kind,points:f.points}));
  const places=(island.places??[]).filter(p=>inBox(box,p.point));
  const bridges=island.bridges??[];
  const flags=(island.flags??[]).filter(f=>inBox(box,f.point));
  const fountains=(island.fountains??[]).filter(f=>inBox(box,f.centre));
  const walks=(island.walks??[]).filter(w=>w.points.some(p=>inBox([box[0]-10,box[1]-10,box[2]+10,box[3]+10],p)));
  return {rides,gardens,beaches,fences,places,bridges,flags,fountains,walks,seed:75};
}

// The named places the map and the minimap list for the island (spec 0075: "landmarks registered").
export function islandLandmarks(island){
  const plan=planCentreville(island);if(!plan)return [];
  const out=[];
  for(const r of plan.rides)if(LANDMARK_KINDS.includes(r.kind)&&r.name)out.push({id:'landmark:'+r.id,name:r.name,kind:r.type,point:r.centre,osmId:r.osmId});
  for(const b of plan.beaches)if(b.name==='Manitou Beach')out.push({id:'landmark:centre-island-beach',name:'Centre Island Beach',kind:'beach',point:[b.centre[0],b.centre[1]],osmId:b.osmId});
  for(const p of plan.places)if(p.name==="Franklin Children's Garden")out.push({id:'landmark:franklin-garden',name:p.name,kind:'garden',point:p.point,osmId:p.osmId});
  return out;
}

// Umbrellas, chairs and lifeguard stands along the beach: seeded points on the sand, a little way from its edge.
export function planBeachFurniture(beach,contains){
  if(/nude|clothing/i.test(beach.name??''))return []; // sand only: nothing is staged there
  const random=mulberry(7500+Math.round(beach.centre[0])),ring=open(beach.points),items=[];
  const [x0,z0,x1,z1]=beach.box;
  for(let x=x0+6;x<x1-6;x+=9)for(let z=z0+6;z<z1-6;z+=9){
    const p=[x+random()*5-2.5,z+random()*5-2.5];
    if(!pointInPolygon(p,ring)||contains(...p))continue;
    const r=random();
    if(r<.30)items.push({kind:'umbrella',x:p[0],z:p[1],turn:random()*Math.PI,colour:[0xd9546e,0xf3c316,0x4f8fc0,0xf2eee4,0xe58a3a][Math.floor(random()*5)]});
    else if(r<.36)items.push({kind:'towel',x:p[0],z:p[1],turn:random()*Math.PI,colour:[0xd9546e,0x4f8fc0,0xf3c316][Math.floor(random()*3)]});
    else if(r<.385)items.push({kind:'lifeguard',x:p[0],z:p[1],turn:Math.PI*.5});
  }
  return items;
}
