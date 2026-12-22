import data from './front-street-osm.json' with {type:'json'};
import {measure} from './toronto-street-art.js';
import {quayTrafficPlan} from './toronto-traffic.js';

// Spec 0113: cars on Front St in front of Union Station. The street is two-way with four lanes west of York St and two one-way
// carriageways past the station; one lane each way follows them end to end. Behaviour is illustrative, the street is OSM's.
const SMOOTH=12;      // samples (half a metre each) on both sides
const YONGE=7093;     // x of Yonge St: Front St is one-way eastbound beyond it
export function frontStreetPlan(drives=data.drives){
  const lane=(ways,id)=>quayTrafficPlan(ways).routes.find(r=>r.id===id)?.points??[];
  const front=drives.filter(d=>d.street!=='yonge'),yonge=drives.filter(d=>d.street==='yonge');
  // Westbound cars come down Yonge St and turn right onto Front St.
  const down=lane(yonge,'quay-east'),along=lane(front.filter(d=>d.points.every(([x])=>x<YONGE)),'quay-west');
  const routes=[['front-east',lane(front,'quay-east')],['front-west',[...down,...along],down.length]].filter(([,points])=>points.length>1).map(([id,raw,corner])=>{
    // The lane moves sideways where the carriageways part and where ways meet: eased, which also rounds the corner.
    const points=raw.map((_,i)=>{const j=Math.min(SMOOTH,i,raw.length-1-i);let x=0,z=0;
      for(let k=i-j;k<=i+j;k++){x+=raw[k][0];z+=raw[k][1];}return [x/(2*j+1),z/(2*j+1)];});
    const cum=measure(points);
    return {id,points,cum,length:cum.at(-1),slow:corner?[cum[corner]-12,cum[corner]+8]:null,merge:null,mergeInto:null,speed:9.5};
  });
  return {routes,sources:routes.map(r=>({routes:[r.id],weights:[1]})),parked:[],lanes:true};
}
