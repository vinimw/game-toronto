// Spec 0114: what the lookout of Riverdale Park sees beyond the built squares of the city: the canopy of the Don Valley and Cabbagetown and the
// low roofs among it, from public/data/toronto-riverdale.json (tools/build_riverdale_view.py). The towers are toronto-skyline.js.
// Two draw calls: every tree is one upright picture that turns to the camera, every roof a plain prism. A square that is built in detail
// takes its trees and roofs out of here. World metres (x east, z south).
import * as THREE from 'three';
import {groundY} from './toronto-ground.js';
import {sectorId} from './toronto-sectors.js';
import {canvas,maskedTexture} from './toronto-batch.js';

const random=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);};

// Four crowns side by side. Red: light on the leaves (1 on the sunlit upper side); alpha: the crown's shape.
export function crownTexture(size=128){
  const [paint,p]=canvas(size*4,size),[mask,m]=canvas(size*4,size),rand=random(77);
  p.fillStyle='#404040';p.fillRect(0,0,size*4,size);m.fillStyle='#000';m.fillRect(0,0,size*4,size);
  for(let k=0;k<4;k++){
    const cx=(k+.5)*size,wide=[.40,.36,.43,.33][k]*size,tall=[.42,.45,.38,.46][k]*size,cy=size-tall*1.06;
    m.fillStyle='#fff';p.fillStyle='#2c2c2c';
    m.fillRect(cx-size*.02,size*.7,size*.04,size*.3);p.fillRect(cx-size*.03,size*.7,size*.06,size*.3);
    const leaves=[];
    for(let i=0;i<420;i++){
      const a=rand()*Math.PI*2,r=Math.sqrt(rand()),x=Math.cos(a)*r*wide,y=Math.sin(a)*r*tall*(Math.sin(a)>0?.82:1);
      leaves.push([x,y,size*(.024+rand()*.034)]);
    }
    leaves.sort((a,b)=>b[1]-a[1]);
    for(const [x,y,r] of leaves){
      const light=Math.max(.12,Math.min(1,.46-y/tall*.42+(rand()-.5)*.3)),v=Math.round(light*255);
      m.beginPath();m.arc(cx+x,cy+y,r,0,7);m.fill();
      p.fillStyle=`rgb(${v},${v},${v})`;p.beginPath();p.arc(cx+x,cy+y-r*.15,r*.95,0,7);p.fill();
    }
  }
  return maskedTexture(paint,mask,{repeat:false,anisotropy:1});
}

function treeMaterial(){
  return new THREE.ShaderMaterial({
    uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{map:{value:null},uDeep:{value:new THREE.Color(0x1a2115)},uLeaf:{value:new THREE.Color(0x454f27)},uGold:{value:new THREE.Color(0xa97a3a)}}]),
    vertexShader:`attribute vec4 tree;varying vec2 vUv;varying float vTone;
      #include <fog_pars_vertex>
      void main(){
        float kind=floor(fract(tree.w*7.31)*4.);
        vec3 base=tree.xyz,toEye=cameraPosition-base;vec2 side=normalize(vec2(toEye.z,-toEye.x));
        float height=floor(tree.w),width=height*(.92+fract(tree.w)*.35);
        vec3 at=base+vec3(side.x*position.x*width,position.y*height,side.y*position.x*width);
        vUv=vec2((position.x+.5+kind)/4.,position.y);vTone=fract(tree.w*3.77);
        vec4 mvPosition=viewMatrix*vec4(at,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`uniform sampler2D map;uniform vec3 uDeep,uLeaf,uGold;varying vec2 vUv;varying float vTone;
      #include <fog_pars_fragment>
      void main(){
        vec4 crown=texture2D(map,vUv);if(crown.a<.5)discard;
        vec3 color=mix(uDeep,uLeaf*(.78+vTone*.5),smoothstep(.08,.75,crown.r));
        color=mix(color,uGold,smoothstep(.62,1.,crown.r)*(.12+.45*vTone));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog:true});
}

const WALLS=[0x86685a,0x7a6055,0x93786a,0xa9988a,0x8f8a80,0xb3a998,0x74625a],ROOFS=[0x5a5450,0x6a625b,0x4f4b4a,0x77706a];
// Outlines [height, x, z, x, z, …] as prisms: vertices without an index, and the vertex range of each building.
export function roofGeometry(roofs){
  const position=[],normal=[],color=[],ranges=[],wall=new THREE.Color(),roof=new THREE.Color();
  const vertex=(x,y,z,nx,ny,nz,c)=>{position.push(x,y,z);normal.push(nx,ny,nz);color.push(c.r,c.g,c.b);};
  for(const [height,...flat] of roofs){
    const ring=[];for(let i=0;i<flat.length;i+=2)ring.push([flat[i],flat[i+1]]);
    if(ring.length<3)continue;
    const start=position.length/3,h=hash(...ring[0]),levels=ring.map(p=>groundY(...p)),low=Math.min(...levels)-.5,top=Math.max(...levels)+height;
    wall.set(WALLS[Math.floor(h*WALLS.length)]);roof.set(ROOFS[Math.floor(h*37)%ROOFS.length]);
    const turn=Math.sign(ring.reduce((t,p,i)=>{const q=ring[(i+1)%ring.length];return t+p[0]*q[1]-q[0]*p[1];},0))||1;
    ring.forEach((a,i)=>{
      const b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5)return;
      const n=[(b[1]-a[1])/l*turn,-(b[0]-a[0])/l*turn],[p,q]=turn>0?[b,a]:[a,b];
      for(const [v,y] of [[p,low],[q,low],[q,top],[p,low],[q,top],[p,top]])vertex(v[0],y,v[1],n[0],0,n[1],wall);
    });
    for(const face of THREE.ShapeUtils.triangulateShape(ring.map(p=>new THREE.Vector2(...p)),[])){
      const [a,b,c]=face.map(i=>ring[i]),up=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1])>0;
      for(const v of up?[a,b,c]:[a,c,b])vertex(v[0],top,v[1],0,1,0,roof);
    }
    ranges.push({sector:sectorId(...ring[0]),start,count:position.length/3-start});
  }
  const g=new THREE.BufferGeometry();
  for(const [name,list] of [['position',position],['normal',normal],['color',color]])g.setAttribute(name,new THREE.Float32BufferAttribute(list,3));
  return {geometry:g,ranges};
}

export function buildRiverdaleView(data,quality='high'){
  const root=new THREE.Group();root.name='toronto:riverdale-view';
  // Trees, grouped by square so that a built one can leave.
  const all=[];for(let i=0;i<data.trees.length;i+=3)all.push(data.trees.slice(i,i+3));
  const placed=all.map(([x,z,height])=>({sector:sectorId(x,z),row:[x,groundY(x,z)-.3,z,height+Math.min(.999,hash(x,z))],rank:hash(z,x)}));
  const plane=new THREE.InstancedBufferGeometry();
  plane.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));plane.setIndex([0,1,2,0,2,3]);
  const rows=new THREE.InstancedBufferAttribute(new Float32Array(placed.length*4),4);rows.setUsage(THREE.DynamicDrawUsage);plane.setAttribute('tree',rows);
  const texture=crownTexture(),material=treeMaterial();material.uniforms.map.value=texture;
  const trees=new THREE.Mesh(plane,material);trees.name='toronto:riverdale-canopy';trees.frustumCulled=false;root.add(trees);
  const {geometry,ranges}=roofGeometry(data.roofs),index=new THREE.BufferAttribute(new Uint32Array(geometry.attributes.position.count),1);
  geometry.setIndex(index);const roofMaterial=new THREE.MeshLambertMaterial({vertexColors:true});
  const roofs=new THREE.Mesh(geometry,roofMaterial);roofs.name='toronto:riverdale-roofs';root.add(roofs);
  let level=quality,shown=null;
  const fill=active=>{
    let n=0;const share=level==='low'?.55:level==='balanced'?.85:1;
    for(const t of placed)if(t.rank<=share&&!active.has(t.sector))rows.array.set(t.row,n++*4);
    plane.instanceCount=n;rows.needsUpdate=true;
    let k=0;for(const r of ranges)if(!active.has(r.sector))for(let i=0;i<r.count;i++)index.array[k++]=r.start+i;
    geometry.setDrawRange(0,k);index.needsUpdate=true;
  };
  const sectors=[...new Set([...placed.map(t=>t.sector),...ranges.map(r=>r.sector)])];
  return {root,
    get stats(){return {trees:plane.instanceCount,roofTriangles:geometry.drawRange.count/3};},
    // `isBuilt(sector)`: the square stands in detail right now.
    sync(isBuilt){const active=sectors.filter(isBuilt),key=level+'|'+active.join();if(key===shown)return;shown=key;fill(new Set(active));},
    setQuality(next){level=next;shown=null;},
    dispose(){root.removeFromParent();plane.dispose();texture.dispose();material.dispose();geometry.dispose();roofMaterial.dispose();}};
}
