import * as THREE from 'three';
import {CANADA_SQUARE} from './midtown-facades.js';
import {nearSegment} from './geo.js';
import {Batch,place} from './toronto-batch.js';
import {addPlinth,groundGrade,groundY} from './toronto-ground.js';
import {normalizeRing} from './building-shape.js';
import {isCarRoad,isPavedWalk} from './toronto-street-art.js';
import {roundelTexture,signTexture} from './toronto-stations.js';

// TTC station exteriors of the V4 corridor (docs/specs/0019), built with their sector. OSM decides
// the form:
// - an OSM `building=train_station` (Lansdowne, Dufferin, Ossington, Christie, Bathurst, Spadina,
//   St George): a one-storey brick-and-glass headhouse on its real footprint, solid, with the
//   station name and the TTC roundel on the face nearest its entrance node;
// - an entrance node on another building's outline (Osgoode in the Four Seasons Centre, St
//   Patrick, St Andrew, Queen's Park's kiosk): a door surround with the TTC sign on that facade;
// - any other street-level entrance node (the sidewalk stairs of University Ave and Front St): a
//   glass-and-steel stair enclosure along the street, solid, with a roundel post.
// Heights, materials and sign sizes are illustrative; no interiors.

const BRICK=0x8c5a45,TRIM=0xb8b0a2,GLASS=0x4f6b78,STEEL=0x3c4044,ROOF=0x55524e,CONCRETE=0xb7b3aa;
const box=(id,sector,kind,[x,z],u,halfX,halfZ,height)=>({id,sector,kind,x,z,halfX,halfZ,yaw:Math.atan2(-u[1],u[0]),height});
const unit=new THREE.BoxGeometry(1,1,1);

function nearestRoad(world,point){
  let best={distance:Infinity,u:[1,0],toward:[0,1]};
  for(const f of world.features)if(isCarRoad(f))for(let i=1;i<f.points.length;i++){
    const a=f.points[i-1],b=f.points[i],d=nearSegment(point,a,b);
    if(d<best.distance){
      const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
      const t=Math.max(0,Math.min(l,(point[0]-a[0])*u[0]+(point[1]-a[1])*u[1])),q=[a[0]+u[0]*t,a[1]+u[1]*t];
      const toward=[(q[0]-point[0])/(d||1),(q[1]-point[1])/(d||1)];
      best={distance:d,u,toward,name:f.tags?.name??''};
    }
  }
  return best;
}

// Spec 0216: a door on a building whose mapped footway is not paved (OSM draws only sidewalks and hard-surfaced walks) would open onto bare lawn. When no
// drawn walk is within 6 m, a concrete strip joins the door to the nearest drawn walk within 30 m, if nothing stands in the way.
export function doorWalk(door,n,walks,buildings){
  let best=null;
  for(const w of walks)for(let i=1;i<w.points.length;i++){
    const a=w.points[i-1],b=w.points[i],d=nearSegment(door,a,b);
    if(d<6)return null;
    if(d>30||(best&&d>=best.d))continue;
    const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=Math.max(0,Math.min(l,((door[0]-a[0])*(b[0]-a[0])+(door[1]-a[1])*(b[1]-a[1]))/l));
    best={d,q:[a[0]+(b[0]-a[0])/l*t,a[1]+(b[1]-a[1])/l*t]};
  }
  if(!best)return null;
  // Leave the door along its outward normal for a metre, then go straight to the walk.
  const start=[door[0]+n[0]*1.2,door[1]+n[1]*1.2],points=[door,start,best.q];
  for(let k=1;k<points.length;k++)for(let s=0;s<=1;s+=.1){
    const p=[points[k-1][0]+(points[k][0]-points[k-1][0])*s,points[k-1][1]+(points[k][1]-points[k-1][1])*s];
    if(k>1)for(const ring of buildings)if(pointInRing(p,ring)||ring.some((c,i)=>nearSegment(p,c,ring[(i+1)%ring.length])<1))return null;
  }
  return points;
}
function pointInRing(p,r){let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>p[1])!==(bz>p[1])&&p[0]<(bx-ax)*(p[1]-az)/(bz-az)+ax)hit=!hit;}return hit;}

export function buildTtcEntrances(world,data,stations=[],quality='high',{stationBuildings=new Set()}={}){
  const root=new THREE.Group();root.name='toronto:ttc-entrances:'+data.sector;
  const solid=new Batch(),glass=new Batch(),owned=[],signs=[],obstacles=[],cameraObstacles=[];
  const byEntrance=new Map(stations.flatMap(s=>s.entrances.map(e=>[e.osmId,{station:s,entrance:e}])));
  const entrances=(data.points??[]).filter(p=>p.type==='subway_entrance'&&!String(p.tags?.level??'0').startsWith('-'));
  const buildings=world.features.filter(f=>f.kind==='building');
  const walks=world.features.filter(f=>isPavedWalk(f)&&!f.edge&&f.points?.length>1);
  const rings=buildings.map(b=>normalizeRing(b.points)).filter(Boolean);
  const sign=(text,at,n,y,width,height,both=false)=>signs.push({text,at,n,y,width,height,both});
  const piece=(batch,c,u,n,s,t,y,w,h,d,color)=>batch.add(unit,place(c[0]+u[0]*s+n[0]*t,y+h/2,c[1]+u[1]*s+n[1]*t,Math.atan2(-u[1],u[0]),[w,h,d]),color);
  // Headhouses on their OSM footprint.
  for(const b of buildings.filter(f=>stationBuildings.has(f.osmId))){
    const ring=normalizeRing(b.points);if(!ring||ring.length<3)continue;
    const {high,low}=groundGrade(ring);Batch.lift=high;
    if(high-low>.05)addPlinth((...q)=>solid.quad(...q),ring,high-low+.3,new THREE.Color(BRICK));
    for(let i=0;i<ring.length;i++){
      const a=ring[i],c=ring[(i+1)%ring.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.05)continue;
      const n=[(c[1]-a[1])/l,-(c[0]-a[0])/l];
      const band=(batch,y0,y1,color)=>batch.quad([a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[a[0],y1,a[1]],new THREE.Color(color),[n[0],0,n[1]]);
      band(solid,0,.8,BRICK);band(glass,.8,3.3,GLASS);band(solid,3.3,4.9,BRICK);
      const count=Math.max(1,Math.round(l/3.6)),u=[(c[0]-a[0])/l,(c[1]-a[1])/l];
      for(let k=0;k<=count;k++)solid.add(unit,place(a[0]+u[0]*l*k/count+n[0]*.1,2.05,a[1]+u[1]*l*k/count+n[1]*.1,Math.atan2(-u[1],u[0]),[.5,2.5,.25]),new THREE.Color(BRICK));
    }
    const tri=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    for(const [i,j,k] of tri)solid.tri([ring[i][0],4.9,ring[i][1]],[ring[j][0],4.9,ring[j][1]],[ring[k][0],4.9,ring[k][1]],new THREE.Color(ROOF),[0,1,0]);
    cameraObstacles.push({kind:'building',id:b.osmId,points:ring,minHeight:low-.3,height:high+4.9});
    Batch.lift=0;
  }
  // Each entrance: the name on its headhouse, a door on a building, or a stair enclosure.
  for(const point of entrances){
    const known=byEntrance.get(point.osmId),p=known?.entrance.door??[point.x,point.z],name=known?.station.name?.toUpperCase()??'';
    let host=null,edge=null;
    for(const b of buildings){
      const ring=normalizeRing(b.points);if(!ring)continue;
      for(let i=0;i<ring.length;i++){const a=ring[i],c=ring[(i+1)%ring.length],d=nearSegment(p,a,c);if(d<1.6&&(!edge||d<edge.d)){host=b;edge={a,c,d,ring};}}
    }
    const y=groundY(...p);
    if(host){
      const l=Math.hypot(edge.c[0]-edge.a[0],edge.c[1]-edge.a[1])||1,u=[(edge.c[0]-edge.a[0])/l,(edge.c[1]-edge.a[1])/l];
      let n=[u[1],-u[0]];
      const inside=q=>{let hit=false;const r=edge.ring;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>q[1])!==(bz>q[1])&&q[0]<(bx-ax)*(q[1]-az)/(bz-az)+ax)hit=!hit;}return hit;};
      if(inside([p[0]+n[0],p[1]+n[1]]))n=[-n[0],-n[1]];
      const setback=host.osmId===CANADA_SQUARE ? .4 : .08;
      const t=(p[0]-edge.a[0])*u[0]+(p[1]-edge.a[1])*u[1],door=[edge.a[0]+u[0]*t+n[0]*setback,edge.a[1]+u[1]*t+n[1]*setback];
      const headhouse=stationBuildings.has(host.osmId),base=headhouse?groundGrade(normalizeRing(host.points)).high:y;
      Batch.lift=base;
      piece(glass,door,u,n,0,.02,0,2.6,2.7,.12,0x2f3d45);
      piece(solid,door,u,n,0,.1,2.7,3.2,.35,.3,STEEL);
      for(const s of [-1.45,1.45])piece(solid,door,u,n,s,.08,0,.25,2.7,.2,STEEL);
      Batch.lift=0;
      const strip=doorWalk(door,n,walks,rings);
      if(strip){
        const col=new THREE.Color(CONCRETE),half=1.3;
        for(let k=1;k<strip.length;k++){
          const a=strip[k-1],b=strip[k],l=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(1,Math.ceil(l/1.5)),w=[-(b[1]-a[1])/l*half,(b[0]-a[0])/l*half];
          for(let i=0;i<steps;i++){
            const p0=[a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps],p1=[a[0]+(b[0]-a[0])*(i+1)/steps,a[1]+(b[1]-a[1])*(i+1)/steps];
            const v=(p,s)=>{const x=p[0]+w[0]*s,z=p[1]+w[1]*s;return [x,groundY(x,z)+.07,z];};
            solid.quad(v(p0,-1),v(p1,-1),v(p1,1),v(p0,1),col,[0,1,0]);
          }
        }
      }
      if(name&&headhouse)sign(name,[door[0]+n[0]*.06,door[1]+n[1]*.06],n,base+4.1,Math.min(9,Math.max(4,name.length*.62)),.85);
      // Spec 0216: the roundel goes on the side with more wall (a door beside an inner corner would bury it in the cross wall).
      const clearance=s=>{
        const c=[door[0]+u[0]*3*s+n[0]*.6,door[1]+u[1]*3*s+n[1]*.6];let m=Infinity;
        for(const b of buildings){const r=normalizeRing(b.points);if(!r)continue;for(let i=0;i<r.length;i++)m=Math.min(m,nearSegment(c,r[i],r[(i+1)%r.length]));}
        return m;
      };
      const side=clearance(-1)>clearance(1)+.05?-1:1;
      sign('TTC',[door[0]+n[0]*.3+u[0]*2.2*side,door[1]+n[1]*.3+u[1]*2.2*side],n,base+(headhouse?4.1:3.4),1,1);
      continue;
    }
    // Sidewalk stair: 4.6 m along the street, 2.2 m across, open at the downhill end.
    const road=nearestRoad(world,p),u=road.u,n=road.toward;
    Batch.lift=y;
    const c=p,W=4.6,D=2.2,H=2.6;
    piece(glass,c,u,n,0,-D/2,0,W,H,.08,GLASS);piece(glass,c,u,n,0,D/2,0,W,H,.08,GLASS);
    piece(glass,c,u,n,W/2,0,0,.08,H,D,GLASS);
    for(const s of [-W/2,W/2])for(const t of [-D/2,D/2])piece(solid,c,u,n,s,t,0,.12,H,.12,STEEL);
    piece(solid,c,u,n,0,0,H,W+.3,.18,D+.3,STEEL);
    const post=[c[0]-u[0]*(W/2+.6)+n[0]*(D/2-.2),c[1]-u[1]*(W/2+.6)+n[1]*(D/2-.2)];
    solid.add(unit,place(post[0],1.6,post[1],0,[.14,3.2,.14]),new THREE.Color(STEEL));
    Batch.lift=0;
    sign('TTC',post,[-u[0],-u[1]],y+3.2,.95,.95,true);
    if(name)sign(name,[c[0]+n[0]*(D/2+.06),c[1]+n[1]*(D/2+.06)],n,y+H-.35,Math.min(W-.4,Math.max(2.2,name.length*.32)),.42);
    const id=`ttc-entrance:${point.osmId}`;
    obstacles.push(box(id,data.sector,'building',c,u,W/2,D/2,H),{id:id+':post',sector:data.sector,kind:'pole',x:post[0],z:post[1],radius:.15,height:3.5});
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[c[0]+u[0]*a*W/2+n[0]*b*D/2,c[1]+u[1]*a*W/2+n[1]*b*D/2]);
    cameraObstacles.push({kind:'canopy',id,points:corners,minHeight:y-.2,height:y+H+.2});
  }
  const mesh=(batch,material,name)=>{
    if(batch.empty){material.dispose();return;}
    const geometry=batch.geometry(),m=new THREE.Mesh(geometry,material);m.name=name;m.receiveShadow=true;m.castShadow=quality==='high';root.add(m);owned.push(geometry,material);
  };
  mesh(solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide}),'toronto:ttc-entrance-body');
  mesh(glass,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.35,transparent:true,opacity:.82,side:THREE.DoubleSide}),'toronto:ttc-entrance-glass');
  if(typeof document!=='undefined'&&signs.length){
    const roundel=roundelTexture();owned.push(roundel);
    const names=new Map();
    for(const s of signs){
      const map=s.text==='TTC'?roundel:names.get(s.text)??(()=>{const t=signTexture(s.text);names.set(s.text,t);owned.push(t);return t;})();
      const material=new THREE.MeshBasicMaterial({map,transparent:s.text==='TTC',alphaTest:s.text==='TTC'?.5:0,side:THREE.FrontSide});
      const geometry=new THREE.PlaneGeometry(s.width,s.height);
      // Spec 0119: a roundel on a post is two planes back to back, each 0.12 m off the post, so neither reads mirrored or sits behind the pole.
      for(const turn of s.both?[0,Math.PI]:[0]){
        const side=turn?-1:1,m=new THREE.Mesh(geometry,material);
        m.position.set(s.at[0]+(s.both?s.n[0]*.12*side:0),s.y,s.at[1]+(s.both?s.n[1]*.12*side:0));
        m.rotation.y=Math.atan2(s.n[0],s.n[1])+turn;m.name='toronto:ttc-sign:'+s.text;root.add(m);
      }
      owned.push(geometry,material);
    }
  }
  return {root,obstacles,cameraObstacles,stats:{entrances:entrances.length,signs:signs.length},
    dispose(){root.removeFromParent();for(const item of owned)item.dispose();}};
}
