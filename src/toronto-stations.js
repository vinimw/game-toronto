import * as THREE from 'three';
import {nearSegment} from './geo.js';
import {Batch,place,canvas,canvasTexture} from './toronto-batch.js';
import {activeGround,addPlinth,groundGrade,groundY} from './toronto-ground.js';
import {normalizeRing} from './building-shape.js';

// Exteriors of Keele and Dundas West stations (docs/specs/0018). Footprints, entrances and the
// bus loops are OSM; the TTC lists both entrances (Keele: east side of Keele St, 63 m north of
// Bloor; Dundas West: west side of Dundas St, 63 m north of Bloor). Facade materials, heights
// and signs are illustrative. No interiors: the arrival point is outside the real door.
//
// Keele: OSM maps the station as one long layer-2 building over Keele St (the platforms are
// above street level), so it is drawn as a deck on piers with a ground-level entrance pavilion at
// each mapped entrance; the street below stays open. Dundas West: a one-storey building, solid.

export const TTC_STATIONS=[
  {id:'keele-station',name:'Keele',label:'KEELE',address:'21 Keele St',building:31367826,style:'keele',kind:'deck',
    entrance:{osmId:547473743,name:'Keele Street'},secondary:{osmId:547473746,name:'Indian Grove'},busLoop:24162080},
  {id:'dundas-west-station',name:'Dundas West',label:'DUNDAS WEST',address:'2365 Dundas St W',building:9406722,style:'dundas-west',kind:'body',
    entrance:{osmId:6481906883,name:'Dundas St West'},busLoop:273270331},
];
const DECK={bottom:5.6,top:10.2};
const CAR=new Set(['primary','secondary','tertiary','residential','unclassified','service']);

// Nearest car road at a point: its direction and how far.
function nearestRoad(world,point){
  let best={distance:Infinity,u:[1,0]};
  for(const f of world.features)if(f.kind==='path'&&CAR.has(f.tags?.highway))for(let i=1;i<f.points.length;i++){
    const a=f.points[i-1],b=f.points[i],d=nearSegment(point,a,b);
    if(d<best.distance){const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;best={distance:d,u:[(b[0]-a[0])/l,(b[1]-a[1])/l],osmId:f.osmId,name:f.tags?.name??''};}
  }
  return best;
}
// Box obstacle in the world-obstacles convention (local x = (cos yaw, -sin yaw)).
const box=(id,station,kind,[x,z],u,halfX,halfZ,height)=>({id,sector:'toronto-stations',station,kind,x,z,halfX,halfZ,yaw:Math.atan2(-u[1],u[0]),height});

const f0=f=>f.points[0];
// Pavilion at an entrance: door on the street side, body set back away from the road.
function pavilion(world,station,entrance,width,depth){
  const road=nearestRoad(world,entrance);
  let u=road.u,n=[u[1],-u[0]];
  // n points from the walk toward the door: along the mapped footway that ends at the entrance
  // node, else away from the nearest road.
  const same=p=>Math.hypot(p[0]-entrance[0],p[1]-entrance[1])<.05;
  const link=world.features.find(f=>f.kind==='path'&&!CAR.has(f.tags?.highway)&&(same(f.points[0])||same(f.points.at(-1))));
  if(link){
    const from=same(f0(link))?link.points[1]:link.points.at(-2),l=Math.hypot(entrance[0]-from[0],entrance[1]-from[1])||1;
    n=[(entrance[0]-from[0])/l,(entrance[1]-from[1])/l];u=[-n[1],n[0]];
  }else if(nearestRoad(world,[entrance[0]+n[0],entrance[1]+n[1]]).distance<road.distance)n=[-n[0],-n[1]];
  const centre=[entrance[0]+n[0]*depth/2,entrance[1]+n[1]*depth/2];
  return {centre,u,n,width,depth,door:entrance,road:road.name};
}

export function ttcStationPlans(world){
  const points=world.city?.points??[],plans=[];
  const nodeAt=id=>{const p=points.find(point=>point.osmId===id);return p?[p.x,p.z]:null;};
  for(const station of TTC_STATIONS){
    const feature=world.features.find(f=>f.osmId===station.building&&f.visual==='ttc-station');
    const entrance=nodeAt(station.entrance.osmId);
    if(!feature||!entrance)continue;
    const ring=normalizeRing(feature.points);
    const plan={...station,feature,ring,entrance,obstacles:[],pavilions:[],piers:[]};
    if(station.kind==='deck'){
      plan.pavilions.push({...pavilion(world,station,entrance,15,10),main:true});
      const second=station.secondary&&nodeAt(station.secondary.osmId);
      if(second)plan.pavilions.push({...pavilion(world,station,second,7,6),main:false});
      plan.piers=deckPiers(world,ring,plan.pavilions);
      // The arrival point: on the walk 1.8 m in front of the Keele Street door.
      const main=plan.pavilions[0];
      plan.destination=[entrance[0]-main.n[0]*1.8,entrance[1]-main.n[1]*1.8];
      plan.heading=Math.atan2(main.n[0],main.n[1]);
      plan.pavilions.forEach((p,i)=>plan.obstacles.push(box(`ttc:${station.id}:pavilion:${i}`,station.id,'building',p.centre,p.u,p.width/2,p.depth/2,DECK.bottom)));
      plan.piers.forEach((p,i)=>plan.obstacles.push({id:`ttc:${station.id}:pier:${i}`,sector:'toronto-stations',station:station.id,kind:'column',x:p[0],z:p[1],radius:.55,height:DECK.bottom}));
    }else{
      // The door is on the outline edge nearest the mapped entrance; the arrival point is outside it.
      let edge=null;
      for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],d=nearSegment(entrance,a,b);if(!edge||d<edge.d)edge={a,b,d};}
      const l=Math.hypot(edge.b[0]-edge.a[0],edge.b[1]-edge.a[1]),u=[(edge.b[0]-edge.a[0])/l,(edge.b[1]-edge.a[1])/l];
      let n=[u[1],-u[0]];
      const inside=p=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>p[1])!==(bz>p[1])&&p[0]<(bx-ax)*(p[1]-az)/(bz-az)+ax)hit=!hit;}return hit;};
      if(inside([entrance[0]+n[0],entrance[1]+n[1]]))n=[-n[0],-n[1]];
      // Project the node on the edge: the door's centre on the facade.
      const t=((entrance[0]-edge.a[0])*u[0]+(entrance[1]-edge.a[1])*u[1]);
      plan.door={at:[edge.a[0]+u[0]*t,edge.a[1]+u[1]*t],u,n};
      plan.destination=[plan.door.at[0]+n[0]*1.8,plan.door.at[1]+n[1]*1.8];
      plan.heading=Math.atan2(-n[0],-n[1]);
    }
    plans.push(plan);
  }
  return plans;
}

// Piers under the deck along its spine, every ~16 m, never on a road, a walk or a pavilion.
function deckPiers(world,ring,pavilions){
  let best=null;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],v=[-u[1],u[0]];
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for(const [x,z] of ring){const pu=x*u[0]+z*u[1],pv=x*v[0]+z*v[1];u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv);}
    if(!best||(u1-u0)*(v1-v0)<best.area)best={area:(u1-u0)*(v1-v0),u,v,u0,u1,v0,v1};
  }
  if(!best)return [];
  if(best.u1-best.u0<best.v1-best.v0){const {u,v,u0,u1,v0,v1}=best;best={u:v,v:[-u[0],-u[1]],u0:v0,u1:v1,v0:-u1,v1:-u0};}
  // Tracks on the deck itself (subway, rail) do not count; streetcar tracks are on the street.
  const paths=world.features.filter(f=>f.kind==='path'||f.kind==='rail'&&f.tags?.railway==='tram');
  const clear=p=>!paths.some(f=>f.points.some((q,i)=>i&&nearSegment(p,f.points[i-1],q)<(CAR.has(f.tags?.highway)?6:2.2)))&&
    !pavilions.some(pv=>Math.abs((p[0]-pv.centre[0])*pv.u[0]+(p[1]-pv.centre[1])*pv.u[1])<pv.width/2+1.5&&Math.abs((p[0]-pv.centre[0])*pv.n[0]+(p[1]-pv.centre[1])*pv.n[1])<pv.depth/2+1.5);
  const inside=p=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>p[1])!==(bz>p[1])&&p[0]<(bx-ax)*(p[1]-az)/(bz-az)+ax)hit=!hit;}return hit;};
  const out=[];
  for(let s=best.u0+4;s<=best.u1-4;s+=16){
    // The deck bends: take the middle of the outline across the spine at this station.
    let lo=Infinity,hi=-Infinity;
    for(let w=best.v0;w<=best.v1;w+=.5){const p=[best.u[0]*s+best.v[0]*w,best.u[1]*s+best.v[1]*w];if(inside(p)){lo=Math.min(lo,w);hi=Math.max(hi,w);}}
    if(!Number.isFinite(lo))continue;
    const w=(lo+hi)/2,p=[best.u[0]*s+best.v[0]*w,best.u[1]*s+best.v[1]*w];
    if(clear(p))out.push(p);
  }
  return out;
}

// Name and TTC roundel textures (browser only: they paint on a canvas).
export function signTexture(text,{background='#1d1f22',color='#f4f1ea'}={}){
  const [element,ctx]=canvas(1024,128);
  ctx.fillStyle=background;ctx.fillRect(0,0,1024,128);
  ctx.fillStyle=color;ctx.font='bold 76px "Helvetica Neue", Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,512,68,980);
  return canvasTexture(element,{repeat:false});
}
export function roundelTexture(){
  const [element,ctx]=canvas(256,256);
  ctx.clearRect(0,0,256,256);
  ctx.fillStyle='#da251d';ctx.beginPath();ctx.arc(128,128,120,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffffff';ctx.font='bold 74px "Helvetica Neue", Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('TTC',128,134);
  return canvasTexture(element,{repeat:false});
}

const STYLE={
  keele:{brick:0xa0674a,trim:0xcfc6b4,glass:0x4d6b75,soffit:0x5d6064,concrete:0xb3aea4,roof:0x6a6560},
  'dundas-west':{brick:0x7a4a3a,trim:0xa8a296,glass:0x557280,soffit:0x4a4d50,concrete:0x9c968c,roof:0x47423f},
};

export function stationBase(plan,ground){
  if(!ground)return 0;
  const main=plan.pavilions?.find(p=>p.main);
  return plan.kind==='deck'&&main?ground.at(...main.centre):ground.grade(plan.ring).high;
}

export function buildTtcStations(world,quality='high'){
  const plans=ttcStationPlans(world);
  const root=new THREE.Group();root.name='toronto:ttc-stations';
  const solid=new Batch(),glass=new Batch(),owned=[];
  const unit=new THREE.BoxGeometry(1,1,1);owned.push(unit);
  const signs=[];
  const wallBand=(batch,ring,y0,y1,color,outward=0)=>{
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
      const n=[(b[1]-a[1])/l,-(b[0]-a[0])/l],o=[n[0]*outward,n[1]*outward];
      batch.quad([a[0]+o[0],y0,a[1]+o[1]],[b[0]+o[0],y0,b[1]+o[1]],[b[0]+o[0],y1,b[1]+o[1]],[a[0]+o[0],y1,a[1]+o[1]],color,[n[0],0,n[1]]);
    }
  };
  const slab=(ring,y,color,up=true)=>{
    const tri=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    for(const [i,j,k] of tri)solid.tri([ring[i][0],y,ring[i][1]],[ring[j][0],y,ring[j][1]],[ring[k][0],y,ring[k][1]],color,[0,up?1:-1,0]);
  };
  // A box in a pavilion's frame: s along the street, t away from it.
  const piece=(batch,frame,s,t,y,w,h,d,color)=>{
    const x=frame.centre[0]+frame.u[0]*s+frame.n[0]*t,z=frame.centre[1]+frame.u[1]*s+frame.n[1]*t;
    batch.add(unit,place(x,y+h/2,z,Math.atan2(-frame.u[1],frame.u[0]),[w,h,d]),color);
  };
  const sign=(text,at,u,n,y,width,height,both=false)=>signs.push({text,at,u,n,y:y+Batch.lift,width,height,both});
  // Spec 0018: Dundas West stands level on the highest ground under it (park rule, with a plinth).
  // Keele's deck keeps its clearance over Keele St: it is levelled at the main pavilion's door and
  // runs into the slope to the west (the ground rises 8 m under it); piers reach their own ground.
  for(const plan of plans){
    const style=STYLE[plan.style];
    const base=stationBase(plan,activeGround());Batch.lift=base;
    if(plan.kind==='deck'){
      const {bottom,top}=DECK;
      wallBand(solid,plan.ring,bottom,bottom+1.1,style.concrete,.02);
      wallBand(glass,plan.ring,bottom+1.1,top-1.3,style.glass);
      wallBand(solid,plan.ring,top-1.3,top,style.brick,.02);
      slab(plan.ring,top,style.roof);slab(plan.ring,bottom,style.soffit,false);
      for(const [x,z] of plan.piers){const foot=groundY(x,z),h=Math.max(.3,base+bottom-foot+.3);Batch.lift=foot-.3;solid.add(unit,place(x,h/2,z,0,[1.1,h,1.1]),style.concrete);}
      for(const p of plan.pavilions){
        const foot=groundY(...p.centre);Batch.lift=foot;
        const h=p.main?base+bottom-foot:3.6;
        // Brick body with a glass storefront on the door side, a canopy over the door.
        piece(solid,p,0,.6,0,p.width,h,p.depth-1.2,style.brick);
        piece(glass,p,0,-p.depth/2+.45,0,p.width-1.2,2.9,.3,style.glass);
        piece(solid,p,0,-p.depth/2+.45,2.9,p.width,.5,.5,style.trim);
        piece(solid,p,0,-p.depth/2-.9,3.25,Math.min(6,p.width-1),.22,2.4,style.soffit);
        const front=[p.centre[0]-p.n[0]*(p.depth/2+.02),p.centre[1]-p.n[1]*(p.depth/2+.02)];
        if(p.main){
          sign(plan.label,front,p.u,[-p.n[0],-p.n[1]],3.5,7,.9);
          sign('TTC',[front[0]+p.u[0]*(p.width/2-1.4),front[1]+p.u[1]*(p.width/2-1.4)],p.u,[-p.n[0],-p.n[1]],4.1,1.3,1.3);
        }else sign('TTC',[front[0]+p.u[0]*1.8,front[1]+p.u[1]*1.8],p.u,[-p.n[0],-p.n[1]],2.4,.9,.9);
        // A roundel on a post by the main door, readable from the sidewalk.
        if(p.main){
          const post=[p.door[0]-p.n[0]*.8+p.u[0]*(p.width/2+.8),p.door[1]-p.n[1]*.8+p.u[1]*(p.width/2+.8)];
          solid.add(unit,place(post[0],1.6,post[1],0,[.14,3.2,.14]),0x3a3d40);
          sign('TTC',post,p.u,[-p.n[0],-p.n[1]],3.2,1,1,true);
          plan.obstacles.push({id:`ttc:${plan.id}:post`,sector:'toronto-stations',station:plan.id,kind:'pole',x:post[0],z:post[1],radius:.15,height:3.5});
        }
      }
    }else{
      const {high,low}=groundGrade(plan.ring);if(high-low>.05)addPlinth((...q)=>solid.quad(...q),plan.ring,high-low+.3,style.brick);
      // Dundas West: plinth, a glass band between brick piers, a deep fascia and a flat roof.
      wallBand(solid,plan.ring,0,.9,style.brick,.01);
      wallBand(glass,plan.ring,.9,3.4,style.glass);
      wallBand(solid,plan.ring,3.4,4.8,style.brick,.04);
      slab(plan.ring,4.8,style.roof);
      for(let i=0;i<plan.ring.length;i++){
        const a=plan.ring[i],b=plan.ring[(i+1)%plan.ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<2)continue;
        const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=[u[1],-u[0]],count=Math.max(1,Math.round(l/3.6));
        for(let k=0;k<=count;k++){
          const x=a[0]+u[0]*l*k/count+n[0]*.12,z=a[1]+u[1]*l*k/count+n[1]*.12;
          solid.add(unit,place(x,2.15,z,Math.atan2(-u[1],u[0]),[.55,2.5,.3]),style.brick);
        }
      }
      const {at,u,n}=plan.door,frame={centre:at,u,n:[-n[0],-n[1]]};
      piece(glass,frame,0,-.2,0,3.8,2.8,.25,0x3a4c58);
      piece(solid,frame,0,-1.3,3.2,6,.25,2.6,style.soffit);
      sign(plan.label,[at[0]+n[0]*.06,at[1]+n[1]*.06],u,n,4.1,8,.8);
      const roundel=[at[0]+u[0]*3.6+n[0]*.06,at[1]+u[1]*3.6+n[1]*.06];
      sign('TTC',roundel,u,n,4.1,1.1,1.1);
      const post=[at[0]+n[0]*2.6-u[0]*3.4,at[1]+n[1]*2.6-u[1]*3.4];
      solid.add(unit,place(post[0],1.6,post[1],0,[.14,3.2,.14]),0x3a3d40);
      sign('TTC',post,u,n,3.2,1,1,true);
      plan.obstacles.push({id:`ttc:${plan.id}:post`,sector:'toronto-stations',station:plan.id,kind:'pole',x:post[0],z:post[1],radius:.15,height:3.5});
    }
  }
  Batch.lift=0;
  const mesh=(batch,material,name)=>{
    if(batch.empty){material.dispose();return;}
    const geometry=batch.geometry(),m=new THREE.Mesh(geometry,material);m.name=name;m.receiveShadow=true;m.castShadow=quality==='high';root.add(m);owned.push(geometry,material);
  };
  mesh(solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,side:THREE.DoubleSide}),'toronto:ttc-station-body');
  mesh(glass,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.35,side:THREE.DoubleSide}),'toronto:ttc-station-glass');
  // Signs: one textured quad each (both faces for the roundels on posts).
  if(typeof document!=='undefined'){
    const roundel=roundelTexture();owned.push(roundel);
    const names=new Map();
    for(const s of signs){
      const map=s.text==='TTC'?roundel:names.get(s.text)??(()=>{const t=signTexture(s.text);names.set(s.text,t);owned.push(t);return t;})();
      const material=new THREE.MeshBasicMaterial({map,transparent:s.text==='TTC',alphaTest:s.text==='TTC'?.5:0,side:THREE.FrontSide});
      const geometry=new THREE.PlaneGeometry(s.width,s.height);
      // Spec 0119: a roundel on a post has a second plane turned half a circle, so the back reads the right way round (a double-sided plane mirrors it).
      for(const turn of s.both?[0,Math.PI]:[0]){
        const m=new THREE.Mesh(geometry,material);
        m.position.set(s.at[0],s.y,s.at[1]);m.rotation.y=Math.atan2(s.n[0],s.n[1])+turn;m.name='toronto:ttc-sign:'+s.text;
        root.add(m);
      }
      owned.push(geometry,material);
    }
  }
  root.userData={system:'toronto-ttc-stations',representation:'OSM footprints and entrances; facades, heights and signs are illustrative'};
  return {root,plans,obstacles:plans.flatMap(p=>p.obstacles),
    stats:{stations:plans.length,piers:plans.reduce((n,p)=>n+p.piers.length,0),triangles:solid.triangles+glass.triangles,signs:signs.length},
    dispose(){root.removeFromParent();for(const item of owned)item.dispose();}};
}
