import * as THREE from 'three';
import {pointInPolygon,seeded} from './geo.js';

// Shared clock for everything on the water's edge (foam, shallows).
export const waterClock={value:0};

const closed=points=>{
  const [a,b]=[points[0],points[points.length-1]];
  return a[0]===b[0]&&a[1]===b[1]?points.slice(0,-1):points;
};

// Rounds the corners of a coarse OSM outline (Chaikin). Long outlines are
// already fine and pass through untouched.
export function smoothOutline(points,passes=2,limit=80){
  let ring=closed(points);
  if(ring.length>=limit)return points;
  for(let pass=0;pass<passes;pass++){
    const next=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      next.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]);
    }
    ring=next;
  }
  return ring;
}

function densify(ring,maxLength){
  const output=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/maxLength));
    for(let j=0;j<steps;j++)output.push([a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps]);
  }
  return output;
}

// The shoreline as points with an inward-pointing unit normal each.
export function shoreRing(points,maxLength=1.5){
  const ring=densify(closed(points),maxLength),count=ring.length;
  // Orient by probing the longest edge, so concave outlines still work.
  let best=0,length=0;
  for(let i=0;i<count;i++){
    const l=Math.hypot(ring[(i+1)%count][0]-ring[i][0],ring[(i+1)%count][1]-ring[i][1]);
    if(l>length){length=l;best=i;}
  }
  const a=ring[best],b=ring[(best+1)%count],l=Math.max(length,1e-6);
  const probe=[(a[0]+b[0])/2+(b[1]-a[1])/l*.3,(a[1]+b[1])/2+(a[0]-b[0])/l*.3];
  const sign=pointInPolygon(probe,points)?1:-1;
  return ring.map((point,i)=>{
    const prev=ring[(i+count-1)%count],next=ring[(i+1)%count];
    const dx=next[0]-prev[0],dz=next[1]-prev[1],size=Math.max(Math.hypot(dx,dz),1e-6);
    return {point,normal:[dz/size*sign,-dx/size*sign]};
  });
}

// How far the bank slopes into the pond: gentle slopes, never a wall.
export const bankInset=drop=>THREE.MathUtils.clamp(drop*1.7,.35,2.4);

const hash=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};
export const bankColors={grass:new THREE.Color(0x93a567),soil:new THREE.Color(0x7b7c51),mud:new THREE.Color(0x504b37)};
const {grass,soil,mud}=bankColors;

// A sloped, shaded bank from the terrain edge down to the waterline.
export function bankGeometry(points,level,terrain){
  const ring=shoreRing(points),positions=[],colors=[];
  const sample=index=>{
    const {point,normal}=ring[index%ring.length],top=Math.max(terrain.at(...point),level+.05);
    const inset=bankInset(top-level),jitter=.9+hash(point[0],point[1])*.2;
    const row=(t,height,color)=>({x:point[0]+normal[0]*inset*t,y:height,z:point[1]+normal[1]*inset*t,color:color.clone().multiplyScalar(jitter)});
    return [row(0,top,grass),row(.42,level+(top-level)*.55,soil),row(1,level-.08,mud)];
  };
  let previous=sample(0);
  for(let i=1;i<=ring.length;i++){
    const current=sample(i);
    for(let r=0;r<2;r++){
      const quad=[previous[r],current[r],current[r+1],previous[r],current[r+1],previous[r+1]];
      for(const v of quad){positions.push(v.x,v.y,v.z);colors.push(v.color.r,v.color.g,v.color.b);}
    }
    previous=current;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

// Foam and shallows start where the bank meets the water. Their alpha pulses
// with the clock so the edge laps instead of sitting still.
export function bandMaterial(pulse){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:.55,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.edgeTime=waterClock;
    shader.vertexShader='varying vec3 vEdge;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvEdge=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=`uniform float edgeTime;varying vec3 vEdge;\n`+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
      float lap=.5+.5*sin(edgeTime*1.7+vEdge.x*.8+vEdge.z*.6)*sin(edgeTime*.9-vEdge.x*.5+vEdge.z*.9);
      diffuseColor.a*=${pulse?'.55+.45*lap':'.86+.14*lap'};`);
  };
  material.customProgramCacheKey=()=>'water-edge-'+pulse;
  return material;
}

// A tuft of six leaning blades, shared by ponds and streams.
export function createReedGeometry(){
  const blades=[];
  for(let i=0;i<6;i++){
    const angle=i*2.399,x=Math.cos(angle),z=Math.sin(angle);
    blades.push(x*.05-z*.025,0,z*.05+x*.025,x*.05+z*.025,0,z*.05-x*.025,x*.2,.55+i*.07,z*.2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));
  geometry.computeVertexNormals();
  return geometry;
}

const edgeShallow=new THREE.Color(0x5b9a68),midShallow=new THREE.Color(0x4a9486),deepShallow=new THREE.Color(0x3b8d9c),foamColor=new THREE.Color(0xeef4ea);
// Shallows, a foam line and, for small ponds, reeds and lily pads.
export function buildWaterEdge({points,level,terrain,osmId=0,plants=true}){
  const root=new THREE.Group();root.name='water-edge:'+osmId;
  const ring=shoreRing(points,1.6),random=seeded(Math.abs(osmId)%2147483000+11);
  const size=Math.sqrt(Math.abs(ring.reduce((sum,{point},i)=>{
    const next=ring[(i+1)%ring.length].point;return sum+point[0]*next[1]-next[0]*point[1];},0))/2);
  const wide=THREE.MathUtils.clamp(size*.16,1.3,4.4),y=level+.03;
  const shallow=[],shallowColors=[],foam=[],foamColors=[];
  const rowAt=({point,normal})=>{
    const top=Math.max(terrain.at(...point),level+.05),start=bankInset(top-level);
    const at=distance=>[point[0]+normal[0]*distance,y,point[1]+normal[1]*distance];
    return {start,at};
  };
  // Two adjacent depth rows of a segment become a quad; colour and alpha follow the depth row.
  const strip=(target,colourTarget,rows,colours,alphas)=>{
    for(let k=0;k<rows.length-1;k++){
      const [p0,p1]=rows[k],[q0,q1]=rows[k+1];
      for(const [v,c] of [[p0,k],[p1,k],[q1,k+1],[p0,k],[q1,k+1],[q0,k+1]]){
        target.push(...v);colourTarget.push(colours[c].r,colours[c].g,colours[c].b,alphas[c]);
      }
    }
  };
  let previous=rowAt(ring[0]);
  for(let i=1;i<=ring.length;i++){
    const current=rowAt(ring[i%ring.length]);
    const across=depths=>depths.map(d=>[previous.at(previous.start+d),current.at(current.start+d)]);
    strip(shallow,shallowColors,across([0,wide*.45,wide]),[edgeShallow,midShallow,deepShallow],[.9,.55,0]);
    strip(foam,foamColors,across([-.05,.2,.55]),[foamColor,foamColor,foamColor],[.15,.7,0]);
    previous=current;
  }
  for(const [positions,colours,pulse] of [[shallow,shallowColors,false],[foam,foamColors,true]]){
    if(!positions.length)continue;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,4));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(positions.map((_,i)=>i%3===1?1:0),3));
    const mesh=new THREE.Mesh(geometry,bandMaterial(pulse));mesh.renderOrder=2;root.add(mesh);
  }
  if(!plants||size<3)return root;

  // Reeds stand in the shallows, lily pads float a little further out.
  const reeds=[],pads=[],blooms=[];
  ring.forEach(({point,normal},i)=>{
    if(i%2)return;
    const {start}=rowAt({point,normal});
    if(random()<.55){
      const d=start+.1+random()*1.1;
      reeds.push([point[0]+normal[0]*d,point[1]+normal[1]*d,.7+random()*.7,random()*Math.PI*2]);
    }
    if(random()<.16){
      const d=start+wide*.8+random()*Math.min(size*.22,5),centre=[point[0]+normal[0]*d,point[1]+normal[1]*d];
      for(let k=0;k<2+Math.floor(random()*4);k++){
        const spot=[centre[0]+(random()-.5)*2.6,centre[1]+(random()-.5)*2.6];
        if(!pointInPolygon(spot,points))continue;
        const radius=.3+random()*.28;
        pads.push([spot[0],spot[1],radius,random()*Math.PI*2]);
        if(random()<.18)blooms.push([spot[0]+.08,spot[1]-.04,radius*.45]);
      }
    }
  });
  const dummy=new THREE.Object3D(),tint=new THREE.Color();
  const make=(geometry,list,place,colour)=>{
    if(!list.length)return;
    const material=new THREE.MeshStandardMaterial({roughness:.9,side:THREE.DoubleSide});
    const mesh=new THREE.InstancedMesh(geometry,material,list.length);
    list.forEach((item,index)=>{place(item);dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);mesh.setColorAt(index,tint.setHex(colour(index)));});
    root.add(mesh);
  };
  const reedGeometry=createReedGeometry();
  make(reedGeometry,reeds,([x,z,scale,yaw])=>{dummy.position.set(x,level-.04,z);dummy.scale.set(scale,scale*1.2,scale);dummy.rotation.set(0,yaw,0);},
    index=>[0x6b7d45,0x7f8f4e,0x5d7340][index%3]);
  make(new THREE.CircleGeometry(1,9,.5,Math.PI*1.88).rotateX(-Math.PI/2),pads,([x,z,radius,yaw])=>{dummy.position.set(x,y+.015,z);dummy.scale.set(radius,1,radius);dummy.rotation.set(0,yaw,0);},
    index=>[0x4f7b3a,0x5f8a40,0x436f36,0x6f9644][index%4]);
  make(new THREE.IcosahedronGeometry(1,0),blooms,([x,z,radius])=>{dummy.position.set(x,y+.07,z);dummy.scale.set(radius,radius*.6,radius);dummy.rotation.set(0,x,0);},
    index=>index%3?0xf4d6e2:0xfff4f0);
  return root;
}
