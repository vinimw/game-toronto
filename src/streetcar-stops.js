// Spec 0099: St Clair's streetcar right of way inside one sector: the platforms with their shelters, railings and stop signs, the planted
// medians between the tracks and the carriageways, the overhead line on its poles, the soil squares of the street trees. The layout is
// src/streetcar-line.js; platforms are OSM's, their finish, the planting, the poles and the trees are ILLUSTRATIVE.
import * as THREE from 'three';
import {Batch,place,bar} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {PLATFORM,MEDIAN,TUNNEL} from './streetcar-line.js';

const SLAB=0xc3bfb6,EDGE=0x9d9991,TACTILE=0xe6b92a,KERB=0xb5b1a8,GRASS=0x76854e,SOIL=0x5a4636,METAL=0x3b4145,RED=0xc8102e,BENCH=0x8a6a49,POLE=0x59605f;
const SHRUBS=[0x4f7440,0x5f8547,0x3f6339,0x86955a],BLOOMS=[0xb06aa0,0xe0c04a,0xd8d3e6,0xc65a4a];
const STEP=3,WIRE=5.7;
const hash=n=>Math.abs(Math.sin(n*12.9898)*43758.5453)%1;

function nameTexture(name,towards,number='512'){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const c=canvas.getContext('2d');
  c.fillStyle='#c8102e';c.fillRect(0,0,1024,128);c.fillStyle='#fff';c.textBaseline='middle';
  c.font='bold 70px Arial, Helvetica, sans-serif';c.fillText(number,26,68);c.fillRect(170,22,5,84);
  c.font='bold 56px Arial, Helvetica, sans-serif';c.fillText(name,200,50,800);c.font='34px Arial, Helvetica, sans-serif';c.fillText('to '+towards,202,99,800);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

export function buildStreetcarStops(line,bounds,{sector='toronto-streetcar',quality='high',height=groundY,trees=[]}={}){
  const [w,n,e,s]=bounds,inside=p=>p.x>=w&&p.x<e&&p.z>=n&&p.z<s;
  const root=new THREE.Group();root.name='toronto:streetcar-stops';
  const solid=new Batch(),glass=new Batch(),box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,8),blob=new THREE.IcosahedronGeometry(1,quality==='low'?0:1);
  const obstacles=[],textures=[];
  const at=(d,r)=>line.axis.at(d,r),Y=(d,r)=>{const p=at(d,r);return height(p.x,p.z);};
  const V=(d,r,y)=>{const p=at(d,r);return [p.x,y,p.z];};
  const yaw=d=>{const p=at(d);return Math.atan2(-p.dz,p.dx);};
  const put=(d,r,y,size,color,batch=solid,shape=box)=>{const p=at(d,r);batch.add(shape,place(p.x,y,p.z,yaw(d),size),color);};
  const across=(d,r)=>{const a=at(d,0),b=at(d,r),l=Math.abs(r)||1;return [(b.x-a.x)/l,0,(b.z-a.z)/l];};
  // A raised strip between r0 and r1 (metres from the axis) over the ground, `lift(d)` high: a top and its two sides.
  const strip=(side,a,b,r0,r1,lift,top,edge)=>{
    const steps=Math.max(1,Math.ceil((b-a)/STEP));
    for(let i=0;i<steps;i++){
      const d=a+(b-a)*i/steps,f=a+(b-a)*(i+1)/steps;if(!inside(at((d+f)/2,side*(r0+r1)/2)))continue;
      const i0=side*r0,i1=side*r1,y=(q,r)=>Y(q,r)+lift(q);
      solid.quad(V(d,i0,y(d,i0)),V(f,i0,y(f,i0)),V(f,i1,y(f,i1)),V(d,i1,y(d,i1)),top,[0,1,0]);
      if(edge===null)continue;
      for(const [r,sign] of [[i0,-1],[i1,1]]){const out=across(d,r).map(v=>v*sign);
        solid.quad(V(d,r,Y(d,r)-.1),V(f,r,Y(f,r)-.1),V(f,r,y(f,r)),V(d,r,y(d,r)),edge,out);}
    }
  };
  // ---- Medians: a kerb round grass and low planting ----
  for(const m of line.medians){
    const [a,b]=m.s,side=m.side;
    strip(side,a,b,MEDIAN.inner,MEDIAN.outer,()=>MEDIAN.height,KERB,EDGE);
    strip(side,a+.25,b-.25,MEDIAN.inner+.2,MEDIAN.outer-.2,()=>MEDIAN.height+.025,GRASS,null);
    if(quality==='low')continue;
    // Beds of shrubs and flowers, broken by stretches of plain grass.
    for(let d=a+1.2,k=0;d<b-1.2;d+=quality==='high'?1.35:2,k++){
      const seed=Math.floor(d)*1.7+side*91,bed=Math.floor((d-a)/14)%3;if(bed===2)continue;
      const r=side*(4.27+(hash(seed)-.5)*.8),p=at(d,r);if(!inside(p))continue;
      const size=.34+hash(seed+1)*.26,color=hash(seed+2)<.24?BLOOMS[Math.floor(d/30)%4]:SHRUBS[Math.floor(hash(seed+3)*4)];
      solid.add(blob,place(p.x,height(p.x,p.z)+MEDIAN.height+size*.45,p.z,hash(seed+4)*6,[size,size*(.7+hash(seed+5)*.5),size]),color);
    }
  }
  // ---- Platforms ----
  for(const platform of line.finished?line.platforms:[]){
    const stop=line.stops.find(q=>q.platform===platform);
    if(!platform.s){
      // St Clair Station's loop: a paved platform beside the track, with its sign.
      const p=line.route.at(platform.routeS,3.5);if(!inside(p))continue;
      const along=Math.atan2(-p.dz,p.dx),y=height(p.x,p.z);
      const local=(u,v)=>{const q=line.route.at(platform.routeS+u,v);return [q.x,q.z];};
      for(let u=-15;u<15;u+=2.5){
        const quad=[local(u,1.35),local(u+2.5,1.35),local(u+2.5,3.7),local(u,3.7)].map(([x,z])=>[x,height(x,z)+.08,z]);
        solid.quad(...quad,SLAB,[0,1,0]);
        const t=[local(u,1.35),local(u+2.5,1.35),local(u+2.5,1.95),local(u,1.95)].map(([x,z])=>[x,height(x,z)+.095,z]);solid.quad(...t,TACTILE,[0,1,0]);
      }
      signs(stop,p.x,y,p.z,along);continue;
    }
    const [a,b]=platform.s,side=platform.side,lift=d=>PLATFORM.height*Math.max(0,Math.min(1,Math.min(d-a,b-d)/PLATFORM.ramp));
    const mid=(a+b)/2;
    // The slopes at both ends and the level part between them are cut at the same places as her feet (`platformAt`).
    for(const [p,q] of [[a,a+PLATFORM.ramp],[a+PLATFORM.ramp,b-PLATFORM.ramp],[b-PLATFORM.ramp,b]]){
      strip(side,p,q,PLATFORM.inner,PLATFORM.outer,lift,SLAB,EDGE);
      strip(side,p,q,PLATFORM.inner+.06,PLATFORM.inner+.62,d=>lift(d)+.012,TACTILE,null);
    }
    // Railing on the traffic side, open at both ends.
    const r=side*(PLATFORM.outer-.1),from=a+PLATFORM.ramp+.4,to=b-PLATFORM.ramp-.4;
    for(let d=from;d<=to+.01;d+=(to-from)/Math.round((to-from)/2)){if(!inside(at(d,r)))continue;put(d,r,Y(d,r)+lift(d)+.55,[.06,1.1,.06],METAL);}
    for(let d=from;d<to-.01;d+=STEP){const f=Math.min(to,d+STEP),m=(d+f)/2;if(!inside(at(m,r)))continue;
      for(const h of [.55,.82,1.1])solid.add(box,bar(V(d,r,Y(d,r)+PLATFORM.height+h),V(f,r,Y(f,r)+PLATFORM.height+h),.05),METAL);
      put(m,r,Y(m,r)+PLATFORM.height+.3,[f-d-.1,.42,.025],0x9fb0b4,glass);
      const p=at(m,r);obstacles.push({id:`streetcar:rail:${platform.osmId}:${Math.round(m)}`,sector,kind:'furniture',x:p.x,z:p.z,halfX:(f-d)/2,halfZ:.05,yaw:yaw(m),height:1.1});}
    const c=at(mid,side*4.7);if(!inside(c))continue;
    const y=Y(mid,side*4.7)+PLATFORM.height,p=(u,v)=>[mid+u,side*v];
    if(platform.shelter){
      // Between the second and third doors: posts, a curved-looking roof in two slabs, glass at the back and the ends, a bench.
      for(const u of [-3.4,-1.15,1.15,3.4])for(const v of [5.05,4.2]){if(v===4.2&&Math.abs(u)<2)continue;put(...p(u,v),y+1.25,[.08,2.5,.08],METAL);}
      put(...p(0,4.6),y+2.56,[7.4,.1,1.35],METAL);put(...p(0,4.62),y+2.64,[7,.08,1.1],0x757c7e);
      put(...p(0,5.06),y+1.3,[6.7,1.9,.03],0xb9cdd0,glass);
      for(const u of [-3.4,3.4])put(...p(u,4.65),y+1.3,[.03,1.9,.8],0xb9cdd0,glass);
      put(...p(-.6,4.86),y+.46,[2.6,.07,.36],BENCH);for(const u of [-1.7,.5])put(...p(u,4.86),y+.23,[.07,.46,.3],METAL);
      put(...p(2.7,5),y+1.35,[1.05,1.55,.05],0xf1efe8);put(...p(2.7,4.965),y+1.62,[.85,.8,.02],0x4a86a8);                   // the map case
      const q=at(...p(0,4.98));obstacles.push({id:'streetcar:shelter:'+platform.osmId,sector,kind:'shelter',x:q.x,z:q.z,halfX:3.45,halfZ:.12,yaw:yaw(mid),height:2.5});
      const g=at(...p(-.6,4.86));obstacles.push({id:'streetcar:bench:'+platform.osmId,sector,kind:'furniture',x:g.x,z:g.z,halfX:1.3,halfZ:.16,yaw:yaw(mid),height:.5});
    }
    put(...p(8.2,5),y+.45,[.45,.9,.4],0x4b5357);put(...p(8.2,5),y+.93,[.5,.06,.45],0x2d3336);                               // a bin
    const post=at(...p(side*-10,4.95));signs(stop,post.x,y,post.z,yaw(mid));
    if(platform.shelter)plate(stop,...p(0,3.93),y+2.72,side);
  }
  // Spec 0199: a street OSM maps as it is (Spadina Ave) has no finished platforms, so each stop gets what marks it: a yellow tactile strip along the
  // car's door side, where the OSM platform is, and the red and white pole with the stop's name, just ahead of where the car's nose stops.
  if(!line.finished)for(const stop of line.stops){
    const point=(u,r)=>line.route.at(stop.s+u,r),mark=point(0,2.5);if(!inside(mark))continue;
    const run=point(-1,0),ahead=point(1,0),along=Math.atan2(-(ahead.z-run.z),ahead.x-run.x);
    for(let u=-14;u<14;u+=2){
      const quad=[point(u,1.5),point(u+2,1.5),point(u+2,2.1),point(u,2.1)].map(q=>[q.x,height(q.x,q.z)+.075,q.z]);
      solid.quad(...quad,TACTILE,[0,1,0]);
    }
    const q=point(-17.5,3.4);if(inside(q))signs(stop,q.x,height(q.x,q.z),q.z,along);
  }
  // The stop's pole: the red and white sign with the route number.
  function signs(stop,x,y,z,along){
    solid.add(cylinder,place(x,y+1.45,z,0,[.04,2.9,.04]),METAL);
    solid.add(box,place(x,y+2.55,z,along,[.62,.78,.05]),0xf4f2ec);solid.add(box,place(x,y+2.72,z,along,[.63,.3,.056]),RED);
    solid.add(box,place(x,y+1.6,z,along,[.42,.6,.04]),0xf4f2ec);
    obstacles.push({id:`streetcar:stop-pole:${line.number}:${stop.index}`,sector,kind:'furniture',x,z,radius:.08,height:2.9});
    const texture=nameTexture(stop.name,stop.towards,line.number);if(!texture||stop.platform.shelter)return;textures.push(texture);
    board(texture,x,y+2.1,z,along,1.9,.24);
  }
  function plate(stop,d,r,y,side){
    const texture=nameTexture(stop.name,stop.towards,line.number);if(!texture)return;textures.push(texture);
    const p=at(d,r);put(d,r+side*.03,y,[5.1,.5,.04],METAL);board(texture,p.x,y,p.z,yaw(d),5,.44);
    // And across the platform's end, for whoever comes along the street.
    for(const u of [-3.75,3.75]){const q=at(d+u,r+side*.65);put(d+u,r+side*.65,y-.02,[.03,.34,1.3],METAL);board(texture,q.x,y-.02,q.z,yaw(d)+Math.PI/2,1.26,.3);}
  }
  function board(texture,x,y,z,along,width,tall){
    const material=new THREE.MeshStandardMaterial({map:texture,roughness:.5});
    for(const flip of [0,Math.PI]){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,tall),material);
      mesh.position.set(x+Math.sin(along+flip)*.035,y,z+Math.cos(along+flip)*.035);mesh.rotation.y=along+flip;mesh.name='toronto:streetcar-sign';root.add(mesh);}
  }
  // ---- Overhead line ----
  for(const d of line.poles){
    const p=at(d);if(!inside(p))continue;const y=Y(d,0);
    put(d,0,y+.18,[.42,.36,.42],EDGE);solid.add(cylinder,place(p.x,y+3.4,p.z,0,[.085,6.8,.085]),POLE);
    put(d,0,y+WIRE+.55,[.07,.07,4.3],POLE);
    for(const r of [-1.75,1.75])put(d,r,y+WIRE+.28,[.03,.5,.03],0x222527);
    obstacles.push({id:'streetcar:pole:'+Math.round(d),sector,kind:'furniture',x:p.x,z:p.z,radius:.2,height:6});
  }
  const wires=[],wire=(p,q,a,b)=>{if(inside({x:(p.x+q.x)/2,z:(p.z+q.z)/2}))wires.push(p.x,a,p.z,q.x,b,q.z);};
  // Over the ramps the wire comes down to the tunnel's roof.
  const wireY=p=>{const f=line.rampHeight(p.x,p.z),g=height(p.x,p.z);return f===null?g+WIRE:Math.max(f+TUNNEL.clear-.35,Math.min(g+WIRE,f+WIRE));};
  const portals=line.tunnels.map(t=>t.portal);
  // Spec 0138: a line on a street as OSM maps it has its wires over its own track, end to end.
  if(!line.finished)for(let d=TUNNEL.inside;d<line.route.length-TUNNEL.inside;d+=6){const p=line.route.at(d),q=line.route.at(d+6);wire(p,q,wireY(p),wireY(q));}
  if(line.finished)for(const r of [-1.75,1.75])for(let d=line.from;d<line.to;d+=6){
    if(portals.length>1&&d+6>Math.min(...portals)&&d<Math.max(...portals))continue;
    const p=at(d,r),q=at(Math.min(line.to,d+6),r);wire(p,q,wireY(p),wireY(q));}
  // Past the avenue's straight part, along St Clair Station's loop.
  if(line.finished)for(let d=line.route.length*.35;d<line.route.length*.65;d+=3){const p=line.route.at(d),q=line.route.at(d+3);
    if(line.axis.project([p.x,p.z]).s<line.to-.5)continue;wire(p,q,height(p.x,p.z)+WIRE,height(q.x,q.z)+WIRE);}
  // ---- Soil squares under the avenue's trees ----
  for(const t of trees){if(!inside(t))continue;const y=height(t.x,t.z);
    solid.add(box,place(t.x,y+.03,t.z,yaw(t.s),[1.5,.1,.86]),EDGE);solid.add(box,place(t.x,y+.045,t.z,yaw(t.s),[1.34,.1,.7]),SOIL);}
  const add=(batch,material,name,shadow)=>{if(batch.empty){material.dispose();return;}const mesh=new THREE.Mesh(batch.geometry(),material);mesh.name=name;mesh.castShadow=shadow&&quality!=='low';mesh.receiveShadow=shadow;root.add(mesh);};
  add(solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),'toronto:streetcar-street',true);
  add(glass,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.3,roughness:.1,metalness:.1,depthWrite:false}),'toronto:streetcar-glass',false);
  if(wires.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));
    const lines=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x2a2d2f,transparent:true,opacity:.7}));lines.name='toronto:streetcar-wires';root.add(lines);}
  box.dispose();cylinder.dispose();blob.dispose();
  return {root,obstacles,empty:!root.children.length,dispose(){root.removeFromParent();root.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});for(const t of textures)t.dispose();}};
}
