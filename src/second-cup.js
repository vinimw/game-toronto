// Spec 0085 (revisão 2): Second Cup, 415 Spadina Rd (Forest Hill Village), at the corner of Spadina Rd and Lonsdale Rd.
// The owner wants its front faithful now and a way in later (an interior is NOT built here). Shared by the landmark
// generator (tools/landmarks/second-cup.mjs), the runtime and the tests. World metres (x east, z south), from the OSM
// outline 1316550314 (`building=commercial`), which holds node 1138448667 (Second Cup, addr 415 Spadina Road,
// `outdoor_seating=yes`) and node 12098014921 (Apotheca Compounding Pharmacy).
import {edges} from './the-parker.js';
import {polygonObstacle} from './world-obstacles.js';

export const SECOND_CUP_ID='second-cup';
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
const facing=(l,dir)=>edges(l.points).filter(e=>e.length>=6).reduce((b,e)=>e.normal[0]*dir[0]+e.normal[1]*dir[1]>b.normal[0]*dir[0]+b.normal[1]*dir[1]?e:b);
// ESTIMATED proportions: storeys, the café's share of the Spadina front (the rest is the pharmacy), the door, the patio.
export const CUP={ground:4.3,upper:3.4,parapet:.9,cafeShare:.5,doorAt:2.3,doorWidth:1.9,patio:2.4};

// The two street fronts: Lonsdale Rd (south) and Spadina Rd (west); the corner where they meet is the café's.
export function secondCupLayout(l){
  const sp=facing(l,[-1,0]),lo=facing(l,[0,1]),gap=p=>Math.min(Math.hypot(p[0]-sp.a[0],p[1]-sp.a[1]),Math.hypot(p[0]-sp.b[0],p[1]-sp.b[1]));
  // Lonsdale's front, oriented from the corner (the end it shares with the Spadina front) eastwards.
  const lonsdale=gap(lo.a)<=gap(lo.b)?lo:{...lo,a:lo.b,b:lo.a,d:[-lo.d[0],-lo.d[1]]},spadina=sp;
  const corner=lonsdale.a,door=add(lonsdale.a,lonsdale.d,CUP.doorAt+CUP.doorWidth/2);
  const patio=[add(add(lonsdale.a,lonsdale.d,CUP.doorAt+CUP.doorWidth+.6),lonsdale.normal,.3),add(add(lonsdale.a,lonsdale.d,lonsdale.length-.5),lonsdale.normal,.3)];
  const tables=[];for(let t=CUP.doorAt+CUP.doorWidth+1.6;t<lonsdale.length-.9;t+=2.6)tables.push(round(add(add(lonsdale.a,lonsdale.d,t),lonsdale.normal,1.3)));
  return {lonsdale,spadina,corner,door,normal:lonsdale.normal,along:lonsdale.d,patio,tables,
    cafeOnSpadina:spadina.length*CUP.cafeShare};
}
// Stable ids for a future way in (`content: 'pending'`): just outside the door, and the corner across the junction.
export function secondCupAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===SECOND_CUP_ID);if(!l)return [];
  const S=secondCupLayout(l),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:SECOND_CUP_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('second-cup:entrance','Second Cup · 415 Spadina Rd',add(S.door,S.normal,2.6),S.door);
  anchor('second-cup:corner','Second Cup from Spadina Rd & Lonsdale Rd',add(add(S.corner,S.normal,13),S.spadina.normal,9),S.corner);
  return out;
}
// The door: where a future interior will be entered (from outside, facing the door).
export const secondCupEntrance=l=>{if(!l)return null;const S=secondCupLayout(l);return {door:round(S.door),point:round(add(S.door,S.normal,1.4)),normal:S.normal};};
// The patio's bistro tables (0.7 m round, with their chairs) block like furniture.
export function secondCupObstacles(l){
  return secondCupLayout(l).tables.map((t,i)=>({...polygonObstacle(`landmark:${SECOND_CUP_ID}:table:${i}`,
    [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[t[0]+a*.75,t[1]+b*.75]),{kind:'furniture',landmark:SECOND_CUP_ID}),height:.8}));
}
