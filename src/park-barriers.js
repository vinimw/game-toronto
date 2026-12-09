import * as THREE from 'three';
import {nearSegment} from './geo.js';
import {createMesher,KIND,compose} from './dressing-mesher.js';
import {createDressingResources} from './entrance-dressing.js';
import {cellSectors} from './park-boardwalks.js';
import {realPathAppearance} from './visual-settings.js';
import {walkableForDressing} from './park-dressing-plan.js';
import {zooFenceRuns,zooBounds} from './high-park-zoo.js';
import {disposeScene} from './scene-resources.js';

// Fences, walls and hedges mapped in OSM, drawn and solid, with ways in and out:
// - a mapped gate opens a gap in the line;
// - where a walkable path meets or crosses a fence, the fence opens to the width of the path;
// - an enclosure no path reaches gets one opening at the point nearest to the closest path.
// The zoo keeps its own fences and gates (`high-park-zoo.js`).
const GATE_HALF=1.3,ENTRANCE_HALF=1.3,OPENING=2.6;
const heights={fence:1.2,hedge:1.0,wall:1.0,retaining_wall:.8,guard_rail:.75};
const thickness={fence:.12,hedge:.9,wall:.32,retaining_wall:.4,guard_rail:.12};

const crossing=(p,q,a,b)=>{
  const d=(q[0]-p[0])*(b[1]-a[1])-(q[1]-p[1])*(b[0]-a[0]);
  if(Math.abs(d)<1e-9)return null;
  const t=((a[0]-p[0])*(b[1]-a[1])-(a[1]-p[1])*(b[0]-a[0]))/d,u=((a[0]-p[0])*(q[1]-p[1])-(a[1]-p[1])*(q[0]-p[0]))/d;
  return t>=0&&t<=1&&u>=0&&u<=1?[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]:null;
};

function inZoo(barrier,zooIds){
  if(zooIds.has(barrier.osmId))return true;
  const [west,north,east,south]=zooBounds;
  return barrier.points.every(([x,z])=>x>west-4&&x<east+4&&z>north-4&&z<south+4);
}

// Every fence segment of the park as {id,osmId,type,a,b}, openings already cut out.
export function barrierSegments(world){
  const zooIds=new Set(zooFenceRuns().map(run=>run.osmId));
  const barriers=(world.barriers??[]).filter(barrier=>!inZoo(barrier,zooIds));
  const trails=world.features.filter(walkableForDressing).flatMap(feature=>{
    const half=realPathAppearance(feature).width/2+.5;
    return feature.points.slice(1).map((b,i)=>({a:feature.points[i],b,half,end:i===0?feature.points[0]:i===feature.points.length-2?b:null}));
  });
  const gates=(world.points??[]).filter(point=>point.type==='gate').map(point=>[point.x,point.z]);
  const segments=[];
  for(const barrier of barriers){
    const points=barrier.points,gaps=points.slice(1).map(()=>[]);
    points.slice(1).forEach((b,i)=>{
      const a=points[i];
      for(const gate of gates)if(nearSegment(gate,a,b)<1.2)gaps[i].push([gate,GATE_HALF]);
      for(const trail of trails){
        const hit=crossing(a,b,trail.a,trail.b);
        if(hit)gaps[i].push([hit,Math.max(1.2,trail.half+.3)]);
        else for(const end of [trail.a,trail.b])if(nearSegment(end,a,b)<.9)gaps[i].push([end,Math.max(1.2,trail.half+.3)]);
      }
    });
    // A closed enclosure no path or gate opens still needs a way in, next to the nearest path.
    if(barrier.closed&&!gaps.some(list=>list.length)){
      let best=null;
      points.slice(1).forEach((b,i)=>{
        const a=points[i],middle=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        for(const trail of trails){
          const d=nearSegment(middle,trail.a,trail.b);
          if(d<40&&(!best||d<best.d))best={d,i,at:middle};
        }
      });
      if(best)gaps[best.i].push([best.at,ENTRANCE_HALF]);
    }
    // Walk the line: cut the mapped/trail openings, and add an opening whenever a stretch would stay
    // closed for longer than MAX, so a fenced field never becomes a cage with one distant door.
    const MAX=barrier.closed?34:56;
    let run=0;
    points.slice(1).forEach((b,i)=>{
      const a=points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length<.05)return;
      const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
      const cuts=gaps[i].map(([at,half])=>{const s=(at[0]-a[0])*dx+(at[1]-a[1])*dz;return [s-half,s+half];}).sort((p,q)=>p[0]-q[0]);
      const pieces=[];let pos=0;
      const emit=(s0,s1)=>{if(s1-s0>=.25)pieces.push([s0,s1]);};
      const advance=limit=>{
        while(run+(limit-pos)>MAX){
          const at=Math.max(pos,pos+MAX-run);
          if(at>=length-.3)break; // let the next segment open it
          emit(pos,at);pos=at+OPENING;run=0;
          if(pos>=limit){pos=limit;return;}
        }
        emit(pos,limit);run+=limit-pos;pos=limit;
      };
      for(const [from,to] of cuts){
        if(to<=pos)continue;
        if(from>pos)advance(Math.min(from,length));
        pos=Math.max(pos,to);run=0;
      }
      if(pos<length)advance(length);
      for(const [s0,s1] of pieces)segments.push({id:'park-fence:'+barrier.osmId+':'+barrier.part+':'+i+':'+Math.round(s0*10),osmId:barrier.osmId,type:barrier.type,use:barrier.use,sport:barrier.sport,
        a:[a[0]+dx*s0,a[1]+dz*s0],b:[a[0]+dx*s1,a[1]+dz*s1]});
    });
  }
  return segments;
}

// Solid boxes for the physical obstacle grid; hedges are thicker than fences.
export function barrierObstacles(world){
  return barrierSegments(world).map(segment=>{
    const dx=segment.b[0]-segment.a[0],dz=segment.b[1]-segment.a[1],length=Math.hypot(dx,dz);
    return {id:segment.id,sector:'park-barriers',kind:segment.type==='hedge'?'hedge':'fence',
      x:(segment.a[0]+segment.b[0])/2,z:(segment.a[1]+segment.b[1])/2,halfX:length/2+.05,halfZ:(thickness[segment.type]??.12)/2+.05,
      yaw:Math.atan2(-dz/length,dx/length),height:heights[segment.type]??1.1};
  });
}

export const barrierSectors=world=>cellSectors('high-park:barriers:',barrierSegments(world).map(segment=>({...segment,points:[segment.a,segment.b]})));

const timber=[0x8d6a41,0x9a7448,0x84613b],stone=0xa49f93,metal=0x6d7075;
const unit=new THREE.BoxGeometry(1,1,1);

export function buildBarriers(world,sector){
  const terrain=world.terrain,resources=createDressingResources(),mesher=createMesher(),root=new THREE.Group(),base=new THREE.Matrix4();
  resources.sign.map.dispose();resources.sign.dispose();resources.all.delete(resources.sign.map);resources.all.delete(resources.sign);
  root.name=sector.id;
  const [west,north,east,south]=sector.bounds,mine=([x,z])=>x>=west&&x<east&&z>=north&&z<south;
  const hedges=[];
  for(const segment of sector.features){
    const {a,b,type}=segment,length=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,yaw=Math.atan2(-dz,dx);
    if(!mine([(a[0]+b[0])/2,(a[1]+b[1])/2]))continue;
    const ya=terrain.at(...a),yb=terrain.at(...b),pitchAngle=Math.atan2(yb-ya,length),mid=[(a[0]+b[0])/2,(ya+yb)/2,(a[1]+b[1])/2];
    if(type==='hedge'){
      for(let s=.4;s<length;s+=.8){
        const x=a[0]+dx*s,z=a[1]+dz*s,jitter=Math.sin(x*3.1+z*2.3);
        hedges.push([x,terrain.at(x,z)+.45,z,.5+.07*jitter,.55+.08*jitter]);
      }
      continue;
    }
    const height=heights[type]??1.1;
    if(type==='wall'||type==='retaining_wall'){
      mesher.add(unit,compose(base,[mid[0],mid[1]+height/2-.05,mid[2]],[0,yaw,-pitchAngle],[length,height,thickness[type]]),stone,{kind:KIND.stone});
      mesher.add(unit,compose(base,[mid[0],mid[1]+height,mid[2]],[0,yaw,-pitchAngle],[length+.04,.08,thickness[type]+.08]),0xb9b3a6,{kind:KIND.stone});
      continue;
    }
    const pitch=segment.use==='pitch'||segment.sport;
    const color=type==='guard_rail'?metal:pitch?0x9aa3a8:timber[Math.abs(segment.osmId)%timber.length];
    const kind=type==='guard_rail'||pitch?KIND.iron:KIND.wood,fenceHeight=pitch?(segment.sport==='baseball'?2.4:1.8):height,posts=Math.max(1,Math.ceil(length/(pitch?3.2:2.6)));
    // Taller end posts frame every opening; the rails run between them.
    for(let k=0;k<=posts;k++){
      const x=a[0]+dx*length*k/posts,z=a[1]+dz*length*k/posts,end=k===0||k===posts,h=fenceHeight+(end?.12:0),ground=terrain.at(x,z);
      mesher.add(unit,compose(base,[x,ground+h/2,z],[0,0,0],[end?.13:.08,h,end?.13:.08]),color,{kind,ground});
      if(end&&!pitch)mesher.add(unit,compose(base,[x,ground+h+.02,z],[0,0,0],[.18,.05,.18]),0xc9b48a,{kind:KIND.wood,ground});
    }
    for(const h of type==='guard_rail'?[.6]:pitch?[fenceHeight]:[.42,fenceHeight*.62,fenceHeight-.1])
      mesher.add(unit,compose(base,[mid[0],mid[1]+h,mid[2]],[0,yaw,-pitchAngle],[length,.07,.05]),color,{kind});
    if(pitch)for(let w=1;w<=6;w++)
      // chain-link read as fine see-through wires, so the field stays visible through it
      mesher.add(unit,compose(base,[mid[0],mid[1]+fenceHeight*w/7,mid[2]],[0,yaw,-pitchAngle],[length,.018,.018]),0xd0d6d9,{kind:KIND.iron});
  }
  const geometry=mesher.build();
  if(geometry){
    const mesh=new THREE.Mesh(geometry,resources.props);mesh.name='barriers';mesh.receiveShadow=true;root.add(mesh);
  }
  const extra=[];
  if(hedges.length){
    const material=new THREE.MeshStandardMaterial({roughness:.95}),mesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),material,hedges.length);
    const dummy=new THREE.Object3D(),tint=new THREE.Color();
    hedges.forEach(([x,y,z,r,h],i)=>{
      dummy.position.set(x,y+h*.3,z);dummy.scale.set(r*1.1,h,r*1.1);dummy.rotation.set(0,x,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,tint.setHex([0x4f7a3b,0x5b8744,0x46702f][i%3]));
    });
    mesh.name='hedge';mesh.receiveShadow=true;root.add(mesh);extra.push(material);
  }
  const triangles=root.children.reduce((n,mesh)=>n+((mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3)*(mesh.count??1),0);
  return {root,resources,materials:extra,triangles};
}
