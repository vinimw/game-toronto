// Spec 0185: ambient cars on almost every street of the city. A quiet flow: a car now and then in a residential street, a few more on the avenues.
// The street network is the overview file's car roads (src/ambient-roads.js), cut into a window of 1.4 km around her; the simulation
// (src/ambient-sim.js) runs only for the streets around her, and at most `cars` of them (half of that on Low quality) are ever alive.
import * as THREE from 'three';
import {buildRoadNet,roadIndexOf,roadsAround} from './ambient-roads.js';
import {signals as signalRegistry,signalNow} from './traffic-signals.js';
import {createAmbient,SPAWN_MAX} from './ambient-sim.js';
import {SHAPES,PAINTS,TAXI,carGeometry,carMaterial,carObstacle,carDistance} from './toronto-traffic.js';
import {groundY} from './toronto-ground.js';
import {place} from './toronto-batch.js';
import {night} from './night-lighting.js';
import {snowTheme} from './snow-theme.js';
import {measure,at} from './toronto-street-art.js';

// The CNE grounds: its own streets are for the fair, not for cars (the midway of spec 0174 lies among them).
export const FAIR_BOX=Object.freeze([3600,1640,4560,2130]);
const FAIR_STREETS=new Set(['Manitoba Drive','Nunavut Road','Nova Scotia Avenue','Canada Boulevard',"Princes' Boulevard",'Newfoundland Road','Ontario Drive']);
const COVER_CELL=8,WINDOW=700,WINDOW_MOVE=330; // the network covers 1.4 km around her and is rebuilt when she walks 330 m from its centre

// `lines`: polylines of the streets that already have cars (src/toronto-traffic.js plans) and of the streetcar tracks. Returns `reject(edge)`.
export function rejectRule({covered=[],tracks=[],fair=FAIR_BOX}={}){
  const mark=(set,line,step)=>{
    const cum=measure(line);
    for(let s=0;s<=cum.at(-1);s+=step){const p=at(line,cum,s);set.add(Math.round(p.x/COVER_CELL)+','+Math.round(p.z/COVER_CELL));}
  };
  const cars=new Set(),rails=new Set();
  for(const line of covered)if(line?.length>1)mark(cars,line,6);
  for(const line of tracks)if(line?.length>1)mark(rails,line,3);
  const near=(set,x,z,reach)=>{
    const cx=Math.round(x/COVER_CELL),cz=Math.round(z/COVER_CELL);
    for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++)if(set.has((cx+i)+','+(cz+j)))return true;
    return false;
  };
  return edge=>{
    const samples=Math.max(2,Math.ceil(edge.len/10)+1);let withCars=0,onRails=false;
    for(let i=0;i<samples;i++){
      const p=at(edge.pts,edge.cum,edge.len*i/(samples-1));
      if(near(cars,p.x,p.z,1))withCars++;
      if(near(rails,p.x,p.z,2)){onRails=true;break;}
    }
    if(onRails||withCars>=samples/2)return true;
    const m=at(edge.pts,edge.cum,edge.len/2);
    return m.x>fair[0]&&m.x<fair[2]&&m.z>fair[1]&&m.z<fair[3]&&FAIR_STREETS.has(edge.name);
  };
}

// What the camera sees, as far as spawning and removing cars go: a wide cone (horizontal), with a margin, plus everything very near.
export function viewOf(camera){
  if(!camera)return null;
  const e=camera.matrixWorld.elements,len=Math.hypot(e[8],e[10])||1,dx=-e[8]/len,dz=-e[10]/len,x=e[12],z=e[14];
  return {sees(px,pz){const rx=px-x,rz=pz-z,d=Math.hypot(rx,rz);return d<18||(rx*dx+rz*dz)/d>.42;}};
}

const lampShader={
  vertex:`uniform float uNight,uPx;attribute float aSize;attribute vec3 aColor;varying float vFade;varying vec3 vColor;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float px=aSize*projectionMatrix[1][1]*uPx*.5/max(-mv.z,1.);
vFade=uNight*smoothstep(300.,150.,-mv.z);vColor=aColor;gl_PointSize=clamp(px,2.,48.);gl_Position=projectionMatrix*mv;}`,
  fragment:`varying float vFade;varying vec3 vColor;
void main(){float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(.3,0.,d),halo=pow(clamp(1.-d,0.,1.),2.);gl_FragColor=vec4(vColor*(halo*.5+core)*vFade,1.);}`,
};

// `world`: the Toronto world (its overview roads). `streets`: {covered, tracks} lines for `rejectRule`. `obstacles`: the scene's obstacle grid.
// `drivable(x, z)` says where a street surface is built. Returns null when the world has no overview roads.
export function buildAmbientTraffic(world,{quality='high',streets={},obstacles=null,drivable=()=>true,cars:most=22}={}){
  const roads=world.city?.overview?.roads;
  if(!roads?.length)return null;
  let level=quality,net=null,index=null,box=null,sim=null,viewer=null,cleared=null;
  const reject=rejectRule(streets),bad=new Set();
  const root=new THREE.Group();root.name='toronto:ambient-traffic';
  const material=carMaterial(),capacity=most;
  const meshes=SHAPES.map(shape=>{
    const mesh=new THREE.InstancedMesh(carGeometry(shape),material,capacity);mesh.name='toronto:ambient-cars:'+shape.name;mesh.receiveShadow=true;mesh.castShadow=quality!=='low';
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,new THREE.Color());mesh.count=0;root.add(mesh);return mesh;
  });
  // Head and tail lamps: one additive Points object, drawn only after dark (the night uniform of src/night-lighting.js).
  const lampCount=capacity*4,lampPos=new Float32Array(lampCount*3),lampColour=new Float32Array(lampCount*3),lampSize=new Float32Array(lampCount).fill(1.5);
  const lampGeometry=new THREE.BufferGeometry();
  lampGeometry.setAttribute('position',new THREE.BufferAttribute(lampPos,3).setUsage(THREE.DynamicDrawUsage));
  lampGeometry.setAttribute('aColor',new THREE.BufferAttribute(lampColour,3).setUsage(THREE.DynamicDrawUsage));
  lampGeometry.setAttribute('aSize',new THREE.BufferAttribute(lampSize,1));
  const lampMaterial=new THREE.ShaderMaterial({uniforms:{uNight:night.amount,uPx:{value:800}},vertexShader:lampShader.vertex,fragmentShader:lampShader.fragment,
    blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,toneMapped:false});
  const lamps=new THREE.Points(lampGeometry,lampMaterial);lamps.name='toronto:ambient-lamps';lamps.frustumCulled=false;lamps.visible=false;
  lamps.onBeforeRender=renderer=>{lampMaterial.uniforms.uPx.value=renderer.getDrawingBufferSize(new THREE.Vector2()).y;};
  root.add(lamps);
  const colour=new THREE.Color(),matrix=new THREE.Matrix4();
  const cap=()=>level==='low'?Math.ceil(most/2):most;
  const start=()=>{sim=createAmbient(net,{maxCars:cap(),drivable,solid:(x,z)=>{const hit=obstacles?.query(x,z,1.1);return Boolean(hit&&hit.obstacle.kind!=='car'&&hit.obstacle.sector!=='toronto-traffic');},
    weather:()=>1-.3*snowTheme.amount,paints:PAINTS.length,lights:{at:(crossing,dx,dz)=>signalRegistry().lightAt(crossing,dx,dz,signalNow())}});if(cleared)sim.clear(cleared);};
  const draw=()=>{
    const counts=meshes.map(()=>0);let l=0;
    for(const car of sim.cars){
      if(viewer&&(Math.abs(car.x-viewer[0])>SPAWN_MAX+60||Math.abs(car.z-viewer[1])>SPAWN_MAX+60))continue;
      const heading=Math.atan2(car.dx,car.dz),mesh=meshes[car.model],i=counts[car.model];
      if(i>=capacity||l+4>lampCount)continue;
      counts[car.model]++;
      const fx=Math.sin(heading)*1.3,fz=Math.cos(heading)*1.3,yf=groundY(car.x+fx,car.z+fz),yb=groundY(car.x-fx,car.z-fz),y=.04+(yf+yb)/2;
      mesh.setMatrixAt(i,matrix.copy(place(car.x,y,car.z,heading,[1,1,1],-Math.atan2(yf-yb,2.6))));
      colour.setHex(car.model===3?TAXI:PAINTS[car.tone%PAINTS.length]);mesh.setColorAt(i,colour);
      // Lamps: two at the front (white), two at the back (red), 0.75 m up, at the sides of the body.
      const sx=Math.cos(heading),sz=-Math.sin(heading),front=2.65,back=2.65;
      for(const [k,end,r,g,b] of [[-1,front,1,.92,.7],[1,front,1,.92,.7],[-1,-back,1,.1,.08],[1,-back,1,.1,.08]]){
        const o=l*3;lampPos[o]=car.x+Math.sin(heading)*end+sx*k*.7;lampPos[o+1]=y+.72;lampPos[o+2]=car.z+Math.cos(heading)*end+sz*k*.7;
        lampColour[o]=r;lampColour[o+1]=g;lampColour[o+2]=b;l++;
      }
    }
    meshes.forEach((mesh,k)=>{mesh.count=counts[k];mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;});
    lampGeometry.setDrawRange(0,l);lampGeometry.attributes.position.needsUpdate=true;lampGeometry.attributes.aColor.needsUpdate=true;
    lamps.visible=l>0&&night.amount.value>.02;
  };
  let solid=new Set();
  const syncObstacles=avatar=>{
    if(!obstacles)return;
    const live=new Set();
    for(const car of sim.cars){
      if(avatar&&(carDistance(car,avatar)<.3||Math.abs(car.x-avatar[0])>60||Math.abs(car.z-avatar[1])>60))continue;
      const o={...carObstacle(car),id:'toronto-ambient-car:'+car.id};live.add(o.id);obstacles.add(o);
    }
    for(const id of solid)if(!live.has(id))obstacles.remove(id);
    solid=live;
  };
  const clearObstacles=()=>{if(obstacles)for(const id of solid)obstacles.remove(id);solid=new Set();};
  return {
    root,
    get ready(){return Boolean(sim);},
    get stats(){return {edges:net?.edges.length??0,box,moving:sim?.cars.length??0,tally:sim?.tally??null,at:sim?sim.cars.slice(0,24).map(c=>[c.id,Math.round(c.x),Math.round(c.z),+c.v.toFixed(1),c.leg.edge.name]):null,want:sim?Object.fromEntries(Object.entries(sim.want).map(([k,v])=>[k,+v.toFixed(2)])):null};},
    get sim(){return sim;},
    get net(){return net;},
    // Once a frame.
    update(dt,avatar,camera=null){
      if(!avatar){if(sim){root.visible=false;clearObstacles();}return;}
      // The network is a window of the map around her, rebuilt when she gets within `WINDOW - 260` m of its edge.
      if(!net||Math.hypot(avatar[0]-box[0],avatar[1]-box[1])>WINDOW_MOVE){
        index??=roadIndexOf(roads);
        box=[avatar[0],avatar[1]];net=buildRoadNet(roadsAround(index,avatar[0],avatar[1],WINDOW),{reject,bad,signals:signalRegistry()});
        if(sim)sim.setNet(net);else start();
      }
      if(!sim)return;
      viewer=avatar;root.visible=true;
      sim.step(Math.min(dt,.1),avatar,viewOf(camera));
      draw();syncObstacles(avatar);
    },
    setClear(fn){cleared=fn;if(sim&&fn)sim.clear(fn);},
    setQuality(next){level=next;for(const m of meshes)m.castShadow=next!=='low';sim?.setMax(cap());},
    clearObstacles,
    dispose(){
      clearObstacles();root.removeFromParent();
      for(const m of meshes){m.geometry.dispose();m.dispose?.();}
      lampGeometry.dispose();lampMaterial.dispose();material.dispose();
    },
  };
}
