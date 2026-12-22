import * as THREE from 'three';
import {Batch} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {sectorId} from './toronto-sectors.js';

// The corridor's skyline (docs/specs/0019, decision 4): every building of 30 m or more in the
// corridor and its context, as a plain prism from the City 3D Massing height on its OSM outline
// (simplified to 16 vertices by the importer), so the towers of University Ave and the Financial
// District stand on the horizon before their sector streams in. One mesh per sector; a sector
// hides its prisms while its detailed buildings are loaded.
//
// The CN Tower is reserved for V5 (decision 8): here only a light, documented placeholder
// silhouette at its OSM position and 553 m height — a tapered shaft, the main pod and the antenna —
// marked `placeholder-v5`, not solid, not walkable and not a finished landmark.

const TOWER=new THREE.Color(0x9aa3a8),TOWER_TOP=new THREE.Color(0x868e93);

function prism(batch,b,color){
  const ring=b.points,base=groundY(...ring[0])-1,top=base+1+b.height;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.05)continue;
    const n=[(c[1]-a[1])/l,-(c[0]-a[0])/l];
    batch.quad([a[0],base,a[1]],[c[0],base,c[1]],[c[0],top,c[1]],[a[0],top,a[1]],color,[n[0],0,n[1]]);
  }
  const tri=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
  for(const [i,j,k] of tri)batch.tri([ring[i][0],top,ring[i][1]],[ring[j][0],top,ring[j][1]],[ring[k][0],top,ring[k][1]],TOWER_TOP,[0,1,0]);
}

function cnPlaceholder(item){
  const root=new THREE.Group();root.name='toronto:cn-tower-placeholder';
  const material=new THREE.MeshLambertMaterial({color:0xb9b6ae});
  const [x,z]=item.position,y=groundY(x,z),h=item.height;
  const add=(geometry,at)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x,y+at,z);root.add(m);return m;};
  add(new THREE.CylinderGeometry(4.5,15,h*.62,12),h*.31);          // concrete shaft to the main pod
  add(new THREE.CylinderGeometry(21,18,h*.04,20),h*.62);           // main pod (~342 m)
  add(new THREE.CylinderGeometry(3.6,4.5,h*.17,10),h*.62+h*.085);  // upper shaft
  add(new THREE.CylinderGeometry(6,6,h*.015,12),h*.80);            // SkyPod
  add(new THREE.CylinderGeometry(.9,2.2,h*.19,8),h*.80+h*.095);   // antenna
  root.userData={system:'toronto-landmark-placeholder',id:item.id,status:item.status,osmId:item.osmId,
    note:'Provisional silhouette (V5): OSM position, 553 m tall; illustrative shapes, no collision, no interior.'};
  return {root,dispose(){root.removeFromParent();root.traverse(o=>o.geometry?.dispose());material.dispose();}};
}

// Spec 0109 (revisão 2): bands of windows on the distant prisms, so a tower whose square is still loading does not read as a blank wall. Painted
// by the fragment shader (no texture, no geometry) and faded out where a storey is thinner than a couple of pixels.
// Spec 0114: `glow` (0 by day, 1 at the sunset of Riverdale Park) lights part of the windows. Seen from 3 km a storey is about a pixel, so the lit
// panes blend into the mean light of their patch of wall, and larger patches keep some variety.
function skylineMaterial(){
  const material=new THREE.MeshLambertMaterial({vertexColors:true}),glow={value:0};
  material.userData.glow=glow;
  material.onBeforeCompile=shader=>{
    shader.uniforms.uGlow=glow;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTower;varying vec3 vSide;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvTower=(modelMatrix*vec4(position,1.0)).xyz;vSide=normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTower;varying vec3 vSide;uniform float uGlow;\nfloat lampHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=lamps*uGlow;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 lamps=vec3(0.);
      if(abs(vSide.y)<.5){
        vec2 wall=vec2(dot(vTower.xz,normalize(vec2(-vSide.z,vSide.x)))/3.2,vTower.y/3.5),cell=fract(wall),size=fwidth(wall);
        float pane=step(.12,cell.x)*step(.3,cell.y),seen=1.-smoothstep(.2,.5,max(size.x,size.y));
        diffuseColor.rgb*=1.-.45*mix(.62,pane,seen);
        if(uGlow>0.){
          float near=pane*step(.80,lampHash(floor(wall))),patchy=lampHash(floor(wall/vec2(3.,4.))),far=.15+.16*patchy*patchy;
          float clear=1.-smoothstep(.2,.6,max(size.x,size.y)*.28);
          lamps=mix(vec3(1.,.55,.20),vec3(1.,.70,.36),patchy)*mix(mix(.2,far,clear),near,seen)*.6;
        }
      }`);
  };
  material.customProgramCacheKey=()=>'toronto-skyline-windows-glow';
  return material;
}

export function buildSkyline(data){
  const root=new THREE.Group();root.name='toronto:skyline';
  const material=skylineMaterial();
  const groups=new Map();
  for(const b of data.buildings??[]){
    if(!b.points||b.points.length<3)continue;
    const c=b.points.reduce((t,p)=>[t[0]+p[0]/b.points.length,t[1]+p[1]/b.points.length],[0,0]),id=sectorId(...c);
    if(!groups.has(id))groups.set(id,new Batch());
    const shade=.92+((Math.abs(b.osmId)%13)/13)*.12;
    prism(groups.get(id),b,TOWER.clone().multiplyScalar(shade));
  }
  const meshes=new Map(),owned=[material];
  for(const [id,batch] of groups){
    const geometry=batch.geometry(),mesh=new THREE.Mesh(geometry,material);mesh.name='toronto:skyline:'+id;
    root.add(mesh);meshes.set(id,mesh);owned.push(geometry);
  }
  const placeholders=(data.placeholders??[]).filter(p=>p.id==='cn-tower').map(cnPlaceholder);
  for(const p of placeholders)root.add(p.root);
  return {root,placeholders:placeholders.map(p=>p.root.userData),
    stats:{buildings:data.buildings?.length??0,sectors:groups.size},
    setGlow(value){material.userData.glow.value=value;},
    // Hide a sector's prisms while it is built in detail.
    sync(isActive){for(const [id,mesh] of meshes)mesh.visible=!isActive(id);},
    dispose(){root.removeFromParent();for(const item of owned)item.dispose();for(const p of placeholders)p.dispose();}};
}
