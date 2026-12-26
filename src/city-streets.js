import * as THREE from 'three';
import {nearSegment} from './geo.js';
import {createGridIndex,pointsBounds} from './spatial-index.js';
import {realPathAppearance} from './visual-settings.js';
import {night,lampHalos} from './night-lighting.js'; // spec 0153
import {cityArea} from './toronto-city.js';
import {cornerPlan} from './street-corners.js';

// Urban street finish for the High Park → station corridor (docs/specs/0015).
// Everything here is placed from OSM: kerbs follow mapped road centrelines and
// their tagged width, crosswalk paint only on crossings with mapped markings,
// signal poles only at signalised crossings, lamps and bike docks only at mapped
// nodes. Shapes and colours are illustrative.

const ROADS=new Set(['primary','secondary','tertiary','residential','unclassified','service']);
// The gate's own kerbs and ladder are drawn by the north entrance art (spec 0006).
const ENTRANCE_ROAD=23661349,ENTRANCE_CROSSING=719506062;
const inside=([x,z],[w,n,e,s],pad=0)=>x>=w-pad&&x<=e+pad&&z>=n-pad&&z<=s+pad;
const touches=(points,area,pad)=>points.some(point=>inside(point,area,pad));

export function streetPlan(world,area=cityArea){
  const roads=world.features.filter(f=>f.kind==='path'&&ROADS.has(f.tags?.highway)&&touches(f.points,area,30)&&
    !['parking_aisle'].includes(f.tags?.service)).map(f=>({feature:f,half:realPathAppearance(f).width/2}));
  const crossings=world.features.filter(f=>f.kind==='path'&&f.tags?.footway==='crossing'&&touches(f.points,area,0));
  const buildings=world.features.filter(f=>f.kind==='building'&&touches(f.points,area,20));
  // Spec 0018: grid indexes keep these lookups local on the 1.5 km Bloor St W box.
  const roadIndex=createGridIndex(roads,road=>pointsBounds(road.feature.points,road.half+.5));
  const crossingIndex=createGridIndex(crossings,c=>pointsBounds(c.points,1.25));
  const buildingIndex=createGridIndex(buildings,b=>pointsBounds(b.points));
  const onRoad=(point,except=null,pad=0)=>roadIndex.near(point,Math.max(0,pad)).map(i=>roads[i]).find(road=>road!==except&&
    road.feature.points.some((p,i)=>i&&nearSegment(point,road.feature.points[i-1],p)<road.half+pad));
  const nearCrossing=point=>crossingIndex.near(point).some(i=>{const c=crossings[i];return c.points.some((p,k)=>k&&nearSegment(point,c.points[k-1],p)<1.25);});
  // Spec 0018: kerb returns round each street corner (the straight kerbs stop at the curve).
  const corners=cornerPlan(world,{half:f=>realPathAppearance(f).width/2,accept:f=>touches(f.points,area,30)});
  // Kerb samples along both road edges, cut where another road, a crossing or a driveway meets it.
  const kerbs=[];
  for(const road of roads){
    const {feature,half}=road,points=feature.points;
    for(const side of [-1,1]){
      let run=[];
      const flush=()=>{if(run.length>1)kerbs.push({osmId:feature.osmId,side,points:run});run=[];};
      for(let i=1;i<points.length;i++){
        const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
        if(length<.05)continue;
        const nx=-dz/length*side,nz=dx/length*side,steps=Math.max(1,Math.ceil(length/.7));
        for(let j=i===1?0:1;j<=steps;j++){
          const t=j/steps,cx=ax+dx*t,cz=az+dz*t,edge=[cx+nx*half,cz+nz*half];
          const skip=!inside(edge,area)||(feature.osmId===ENTRANCE_ROAD&&cz>-127)||onRoad(edge,road,.15)||nearCrossing(edge)||corners.trims(edge)||
            buildingIndex.near(edge).some(i=>pointIn(edge,buildings[i].points));
          if(skip){flush();continue;}
          run.push({x:edge[0],z:edge[1],nx,nz});
        }
      }
      flush();
    }
  }
  const returns=[];
  for(const corner of corners.corners){
    if(corner.roads.includes(ENTRANCE_ROAD))continue;
    returns.push(corner);
    let run=[];
    const flush=()=>{if(run.length>1)kerbs.push({osmId:corner.id,side:0,points:run});run=[];};
    for(const point of corner.arc){
      const skip=!inside(point,area)||nearCrossing(point)||buildingIndex.near(point).some(i=>pointIn(point,buildings[i].points));
      if(skip){flush();continue;}
      const nx=(corner.center[0]-point[0])/corner.radius,nz=(corner.center[1]-point[1])/corner.radius;
      run.push({x:point[0],z:point[1],nx,nz});
    }
    flush();
  }
  // Crosswalk paint where the crossing runs over a road ribbon.
  const paint=[],signalEnds=[];
  // Spec 0088: OSM usually tags the signal on the crossing's own node (`crossing=traffic_signals`), not on the way: a way
  // with such a node on it is signalised too (St Clair Ave W at Spadina Rd had none before).
  const signalCrossingNodes=(world.city?.points??[]).filter(p=>p.type==='crossing'&&p.tags?.crossing==='traffic_signals');
  const signalledWay=crossing=>crossing.tags.crossing==='traffic_signals'||signalCrossingNodes.some(n=>
    crossing.points.some((q,i)=>i&&nearSegment([n.x,n.z],crossing.points[i-1],q)<1.2));
  for(const crossing of crossings){
    if(crossing.osmId===ENTRANCE_CROSSING)continue;
    const markings=crossing.tags['crossing:markings'];
    const painted=['ladder','zebra','yes','lines'].includes(markings);
    const signals=signalledWay(crossing);
    if(!painted&&!signals)continue;
    const start=paint.length;
    let samples=[];
    const flush=()=>{
      if(samples.length>1&&painted)paint.push({osmId:crossing.osmId,markings,signals,samples});
      else if(samples.length>1)unpainted.push(samples);
      samples=[];
    };
    const unpainted=[];
    for(let i=1;i<crossing.points.length;i++){
      const [ax,az]=crossing.points[i-1],[bx,bz]=crossing.points[i],length=Math.hypot(bx-ax,bz-az);
      if(length<.01)continue;
      const steps=Math.ceil(length/.45);
      for(let j=i===1?0:1;j<=steps;j++){
        const t=j/steps,point=[ax+(bx-ax)*t,az+(bz-az)*t];
        if(onRoad(point,null,-.1))samples.push({point,dx:(bx-ax)/length,dz:(bz-az)/length});
        else flush();
      }
    }
    flush();
    if(signals&&paint.length>start)signalEnds.push({osmId:crossing.osmId,
      ends:[paint[start].samples[0],paint.at(-1).samples.at(-1)]});
    else if(signals&&unpainted.length)signalEnds.push({osmId:crossing.osmId,ends:[unpainted[0][0],unpainted.at(-1).at(-1)]});
  }
  // Signal poles at both kerbs of each signalised crossing, beside the walk line.
  const poles=[];
  const signalNodes=(world.city?.points??[]).filter(p=>p.type==='traffic_signals'&&inside([p.x,p.z],area));
  for(const crossing of signalEnds){
    for(const [i,end] of crossing.ends.entries()){
      const out=i===0?-1:1;
      const x=end.point[0]+end.dx*out*1.05-end.dz*1.9,z=end.point[1]+end.dz*out*1.05+end.dx*1.9;
      if(poles.some(p=>Math.hypot(p.x-x,p.z-z)<3)||onRoad([x,z],null,.2))continue;
      const vehicle=signalNodes.some(node=>Math.hypot(node.x-x,node.z-z)<26);
      poles.push({id:'city-signal:'+crossing.osmId+':'+out,osmId:crossing.osmId,x,z,yaw:Math.atan2(-end.dx*out,-end.dz*out),vehicle});
    }
  }
  const lamps=(world.city?.points??[]).filter(p=>p.type==='street_lamp'&&inside([p.x,p.z],area)&&!onRoad([p.x,p.z]))
    .map(p=>({id:'city-lamp:'+p.osmId,osmId:p.osmId,x:p.x,z:p.z,yaw:roadYaw([p.x,p.z],roads,true)}));
  const docks=(world.city?.points??[]).filter(p=>p.type==='bicycle_rental'&&inside([p.x,p.z],area)).map(p=>{
    const count=Math.min(24,Number.parseInt(p.tags.capacity,10)||8);
    return {id:'city-bikeshare:'+p.osmId,osmId:p.osmId,name:p.tags.name??'',...dockLayout(p,world,roadYaw([p.x,p.z],roads),count)};
  });
  return {kerbs,corners:returns,paint,poles,lamps,docks};
}

function pointIn([x,z],polygon){
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [ax,az]=polygon[i],[bx,bz]=polygon[j];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
  }
  return hit;
}


// Spec 0076 (V10): a Bike Share row (up to 24 docks, 17 m) lies along the nearest walk or street, beside it and never across any: it is
// pushed off a walk that it stands on and cut where another walk would cross it (the Centre Island station used to span a path).
function dockLayout(p,world,fallbackYaw,count){
  const walks=world.features.filter(f=>f.kind==='path'&&f.points?.length>1).map(f=>({points:f.points,half:realPathAppearance(f).width/2+.5}));
  let best=Infinity,hit=null;
  for(const w of walks)for(let i=1;i<w.points.length;i++){
    const a=w.points[i-1],b=w.points[i],vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((p.x-a[0])*vx+(p.z-a[1])*vz)/n));
    const qx=a[0]+vx*t,qz=a[1]+vz*t,d=Math.hypot(p.x-qx,p.z-qz);
    if(d-w.half<best){best=d-w.half;const l=Math.sqrt(n);hit={ux:vx/l,uz:vz/l,qx,qz,d,half:w.half};}
  }
  if(!hit||best>12)return {x:p.x,z:p.z,yaw:fallbackYaw,count};
  const yaw=Math.atan2(-hit.uz,hit.ux);
  let x=p.x,z=p.z;
  if(best<.3){ // on the walk: slide off it, to the side the point is on
    const nx=hit.d>.05?(p.x-hit.qx)/hit.d:-hit.uz,nz=hit.d>.05?(p.z-hit.qz)/hit.d:hit.ux,out=hit.half+.5;
    x=hit.qx+nx*out;z=hit.qz+nz*out;
  }
  // The usable stretch along the row (local x = (cos yaw, -sin yaw)), cut at the first walk that crosses it either way.
  const ux=Math.cos(yaw),uz=-Math.sin(yaw),span=count*.72+.5,free=dir=>{
    let run=0;
    for(let s=.5;s<=span/2+.4;s+=.5){
      const qx=x+ux*dir*s,qz=z+uz*dir*s;
      if(walks.some(w=>w.points.some((c,i)=>i&&nearSegment([qx,qz],w.points[i-1],c)<w.half)))break;
      run=s;
    }
    return run;
  };
  const lo=free(-1),hi=free(1),len=lo+hi,fit=Math.max(2,Math.min(count,Math.floor((len-.5)/.72)));
  return {x:x+ux*(hi-lo)/2,z:z+uz*(hi-lo)/2,yaw,count:fit};
}

// Direction of the nearest road, so lamp arms and docks line up with it.
function roadYaw(point,roads,facing=false){
  let best=Infinity,yaw=0;
  for(const {feature} of roads)for(let i=1;i<feature.points.length;i++){
    const a=feature.points[i-1],b=feature.points[i],d=nearSegment(point,a,b);
    if(d>=best)continue;
    best=d;
    if(!facing){yaw=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);continue;}
    // Local -Z toward the nearest point of the road (lamp arm over the street).
    const dx=b[0]-a[0],dz=b[1]-a[1],n=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dz)/n));
    yaw=Math.atan2(-(a[0]+dx*t-point[0]),-(a[1]+dz*t-point[1]));
  }
  return yaw;
}

// Solid parts of the plan for the shared obstacle grid, never wider than the mesh.
export function streetObstacles(plan){
  return [
    ...plan.poles.map(p=>({id:p.id,sector:'city-streets',kind:'pole',x:p.x,z:p.z,radius:.11,height:3.4})),
    ...plan.lamps.map(p=>({id:p.id,sector:'city-streets',kind:'pole',x:p.x,z:p.z,radius:.12,height:7})),
    ...plan.docks.map(d=>({id:d.id,sector:'city-streets',kind:'bike-dock',x:d.x,z:d.z,yaw:d.yaw,halfX:d.count*.36+.35,halfZ:.3,height:1.1})),
  ];
}

// `furniture:false` draws only kerbs. Crosswalks are painted by the asphalt builder.
export function buildStreets(world,plan,quality='high',{furniture=true,kerbTop=.15}={}){
  const terrain=world.terrain??{at:()=>0},root=new THREE.Group();root.name='city-streets';
  const resources=[];
  const keep=item=>{resources.push(item);return item;};
  const metal=keep(new THREE.MeshStandardMaterial({color:0x2f3532,roughness:.55,metalness:.5}));
  const head=keep(new THREE.MeshStandardMaterial({color:0x1f2322,roughness:.6}));
  const glowRed=keep(new THREE.MeshStandardMaterial({color:0x5a1410,emissive:0xd8321e,emissiveIntensity:.9}));
  const glowGreen=keep(new THREE.MeshStandardMaterial({color:0x123b22,emissive:0x2fd36a,emissiveIntensity:.8}));
  const walkWhite=keep(new THREE.MeshStandardMaterial({color:0x303030,emissive:0xf1efe4,emissiveIntensity:.7}));
  const bikeBlue=keep(new THREE.MeshStandardMaterial({color:0x3f6f3a,roughness:.5,metalness:.3}));
  const lamp=keep(new THREE.MeshStandardMaterial({color:0xd9d4c4,emissive:0xfff1cc,emissiveIntensity:.25}));
  // Spec 0153: the lamp head burns bright after dark.
  lamp.onBeforeCompile=shader=>{shader.uniforms.lampNight=night.amount;shader.fragmentShader='uniform float lampNight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=1.+lampNight*7.;');};
  lamp.customProgramCacheKey=()=>'city-lamp-night';
  const y=(x,z)=>terrain.at(x,z);
  // Kerbs: vertical face plus top, 0.16 m wide, 0.12 m above the carriageway.
  const kerbPositions=[];
  for(const run of plan.kerbs){
    for(let i=1;i<run.points.length;i++){
      const a=run.points[i-1],b=run.points[i];
      const quad=(p,q,r,s)=>kerbPositions.push(...p,...q,...r,...q,...s,...r);
      const at=(p,off,lift)=>{
        const x=p.x+p.nx*off,z=p.z+p.nz*off;
        return [x,y(x,z)+lift,z];
      };
      quad(at(a,0,.02),at(b,0,.02),at(a,0,kerbTop),at(b,0,kerbTop));
      quad(at(a,0,kerbTop),at(b,0,kerbTop),at(a,.17,kerbTop),at(b,.17,kerbTop));
    }
  }
  if(kerbPositions.length){
    const geometry=keep(new THREE.BufferGeometry());
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(kerbPositions,3));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xbdb9b0,roughness:.92,side:THREE.DoubleSide}));
    resources.push(mesh.material);mesh.name='city-kerbs';mesh.receiveShadow=true;root.add(mesh);
  }
  if(!furniture){
    root.traverse(object=>{if(object.isMesh)object.receiveShadow=true;});
    return {root,dispose(){root.removeFromParent();for(const item of resources)item.dispose();},
      stats:{kerbRuns:plan.kerbs.length,crosswalks:plan.paint.length,signals:0,lamps:0,docks:0}};
  }
  const segments=quality==='low'?6:10;
  const pole=keep(new THREE.CylinderGeometry(.09,.11,1,segments).translate(0,.5,0));
  const box=keep(new THREE.BoxGeometry(1,1,1));
  const part=(geometry,material,position,scale,yaw,parent)=>{
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...position);mesh.scale.set(...scale);mesh.rotation.y=yaw;
    mesh.castShadow=quality==='high';parent.add(mesh);return mesh;
  };
  for(const signal of plan.poles){
    const group=new THREE.Group();group.position.set(signal.x,y(signal.x,signal.z),signal.z);group.rotation.y=signal.yaw;
    group.name=signal.id;group.userData={osmId:signal.osmId,representation:'signal pole at a mapped signalised crossing; position beside the crosswalk inferred'};
    part(pole,metal,[0,0,0],[1,signal.vehicle?5.2:3.3,1],0,group);
    // Pedestrian head facing across the crossing (walk / don't walk).
    part(box,head,[0,2.55,.16],[.34,.48,.22],0,group);
    part(box,walkWhite,[0,2.66,.275],[.22,.16,.02],0,group);
    part(box,glowRed,[0,2.44,.275],[.22,.16,.02],0,group);
    if(signal.vehicle){
      // Three-lamp vehicle head at the top of the corner pole.
      part(box,head,[0,4.6,-.12],[.36,1.05,.3],0,group);
      part(box,glowGreen,[0,4.28,-.28],[.2,.2,.02],0,group);
    }
    root.add(group);
  }
  const halos=[];
  for(const light of plan.lamps){
    const group=new THREE.Group();group.position.set(light.x,y(light.x,light.z),light.z);group.rotation.y=light.yaw;
    group.name=light.id;group.userData={osmId:light.osmId,representation:'mapped street lamp; cobra-head shape illustrative'};
    part(pole,metal,[0,0,0],[1.1,7,1.1],0,group);
    part(box,metal,[0,6.95,-.9],[.08,.08,1.8],0,group);
    part(box,lamp,[0,6.85,-1.8],[.32,.12,.62],0,group);
    halos.push(light.x+Math.sin(light.yaw)*-1.8,y(light.x,light.z)+6.75,light.z+Math.cos(light.yaw)*-1.8); // spec 0153
    root.add(group);
  }
  for(const dock of plan.docks){
    const group=new THREE.Group();group.position.set(dock.x,y(dock.x,dock.z),dock.z);group.rotation.y=dock.yaw;
    group.name=dock.id;group.userData={osmId:dock.osmId,name:dock.name,representation:'mapped Bike Share Toronto station; dock count from capacity, layout illustrative'};
    const span=dock.count*.72;
    part(box,metal,[0,.05,0],[span+.5,.1,.5],0,group);
    for(let i=0;i<dock.count;i++)part(box,bikeBlue,[-span/2+.36+i*.72,.55,0],[.16,.9,.3],0,group);
    part(box,metal,[span/2+.15,.95,0],[.35,1.8,.35],0,group);
    root.add(group);
  }
  const lampGlow=lampHalos(halos,{size:1.9});if(lampGlow){root.add(lampGlow);resources.push(lampGlow.geometry);}
  root.traverse(object=>{if(object.isMesh)object.receiveShadow=true;});
  return {root,dispose(){root.removeFromParent();for(const item of resources)item.dispose();},
    stats:{kerbRuns:plan.kerbs.length,crosswalks:plan.paint.length,signals:plan.poles.length,lamps:plan.lamps.length,docks:plan.docks.length}};
}
